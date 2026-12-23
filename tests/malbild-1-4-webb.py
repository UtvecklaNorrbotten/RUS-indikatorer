"""Kontrollera målbild 1.4 i en iframe med publicerbara data."""
import csv
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def download_rows(page, frame):
    frame.get_by_text("Ladda ned", exact=True).click()
    with page.expect_download() as downloaded:
        frame.get_by_role("button", name="Valda data (CSV)").click()
    with downloaded.value.path().open(encoding="utf-8-sig", newline="") as file:
        return list(csv.reader(file, delimiter=";"))


def check_page(page, indicator, width):
    assert page.locator("body").evaluate(
        "body => body.scrollWidth <= document.documentElement.clientWidth"
    ), (indicator, width)
    expect(page.locator("svg.chart")).to_be_visible()
    expect(page.get_by_role("alert")).to_have_count(0)


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
origin = f"http://127.0.0.1:{server.server_port}"
executable = os.environ.get("RUS_CHROMIUM")

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=executable)
        for width in (1400, 390):
            page = browser.new_page(viewport={"width": width, "height": 900}, accept_downloads=True)
            errors = []
            page.on("pageerror", lambda error: errors.append(error.stack))
            page.goto(f"{origin}/1.4/1/data.json")
            page.set_content(
                '<iframe title="RUS" style="border:0;width:100%;height:373.5px"></iframe>'
            )
            page.evaluate("""
                window.rusHeight = null;
                window.addEventListener('message', event => {
                  const frame = document.querySelector('iframe');
                  if (event.source === frame.contentWindow && event.origin === location.origin
                    && event.data?.type === 'rus:height') window.rusHeight = event.data.height;
                });
            """)
            iframe = page.locator("iframe")
            frame = iframe.content_frame

            def open_indicator(indicator):
                iframe.evaluate("(node, url) => { node.src = url; }", f"{origin}/{indicator}/")
                frame.locator(".panel table").wait_for(state="attached")
                check_page(frame, indicator, width)

            open_indicator("1.4/1")
            expect(frame.locator("tbody tr")).to_have_count(4)
            names = frame.locator("tbody th").all_text_contents()
            chart = frame.locator("svg.chart")
            years = [int(y) for y in chart.locator('text[text-anchor="middle"]').all_text_contents() if y.isdigit()]
            assert years[-1] == max(int(v) for v in frame.get_by_label("Femårsperiod").locator("option").evaluate_all("opts => opts.map(o => o.value)"))
            steps = {b - a for a,b in zip(years, years[1:])}
            assert len(steps) == 1 and steps <= {1, 2, 5, 10, 20, 50}
            first_point = chart.locator("circle").first
            chart.hover(position={"x": float(first_point.get_attribute("cx")), "y": 70})
            expect(frame.locator("caption")).to_contain_text("1998–2002")
            expect(frame.locator(".swatch line")).to_have_count(4)
            expect(frame.locator(".swatch :is(path,circle)")).to_have_count(0)
            expect(chart.locator("g[pointer-events=none] circle")).to_have_count(4)
            frame.get_by_label("Femårsperiod").select_option("2023", force=width < 600)
            assert frame.locator("tbody th").all_text_contents() == names
            expect(frame.locator("caption")).to_have_text("2019–2023")
            expect(chart.get_by_text("Ålder i år", exact=True)).to_have_count(0)
            csv_rows = download_rows(page, frame)
            assert csv_rows[0][0] == "Femårsperiod"
            assert ["2019–2023", "25", "Norrbottens län", "Kvinnor", "83,52"] in csv_rows
            if width >= 600:
                frame.get_by_role("button", name="Norrbottens län · Kvinnor").click()
                expect(frame.get_by_role("button", name="Norrbottens län · Kvinnor")).to_have_attribute("aria-pressed", "true")
                men = frame.get_by_role("button", name="Norrbottens län · Män", exact=True)
                men.hover()
                expect(frame.get_by_role("tooltip").filter(has_text="Ctrl + klick")).to_be_visible()
                men.click(modifiers=["Control"])
                chosen = frame.locator('.series-button[aria-pressed="true"]')
                expect(chosen).to_have_count(2)
                expect(chart.locator('path[stroke-width="3.8"]')).to_have_count(2)
                frame.locator("h1").first.click()
                expect(chosen).to_have_count(0)
                men.click()
                frame.locator("tbody td").first.click()
                expect(chosen).to_have_count(0)
                men.click()
                chart.click(position={"x": 80, "y": 45})
                expect(chosen).to_have_count(0)
                expect(chart.locator('path[stroke-width="3.8"]')).to_have_count(0)
                frame.get_by_role("button", name="Norrbottens län · Kvinnor").click()
                expect(chosen).to_have_count(1)
                point = chart.locator('path[data-line]').first.evaluate("""line => {
                  const p = line.getPointAtLength(line.getTotalLength() * .63);
                  return {x:p.x, y:p.y};
                }""")
                chart.hover(position=point)
                expect(frame.get_by_role("tooltip").filter(has_text="Ctrl + klick")).to_be_visible()
                chart.click(position=point, modifiers=["Control"])
                expect(chosen).to_have_count(2)
                chart.click(position=point)
                expect(chosen).to_have_count(1)
                chart.click(position=point)
                expect(chosen).to_have_count(0)
            page.wait_for_function("window.rusHeight >= 373")
            ticks = chart.locator('text[text-anchor="end"]')
            scale = ticks.all_text_contents()
            assert scale and "0" not in scale
            frame.get_by_role("button", name="Filter", exact=True).click()
            primary = frame.get_by_label("Geografi", exact=True)
            reference = frame.get_by_label("Jämför med", exact=True)
            assert reference.locator("optgroup").evaluate_all("groups=>groups.map(g=>g.label)") == ["Kommuner i Norrbotten"]
            for code, other in [("00","25"),("00","2580"),("25","2581"),("2580","2581")]:
                primary.select_option(code)
                expect(reference.locator(f'option[value="{code}"]')).to_have_count(0)
                reference.select_option(other)
                expect(frame.locator("tbody tr")).to_have_count(4)
                assert ticks.all_text_contents() == scale
            frame.get_by_label("Kön", exact=True).select_option("Kvinnor")
            assert ticks.all_text_contents() == scale
            frame.get_by_label("Visning", exact=True).select_option("index")
            assert "Index" in frame.locator("caption").text_content()
            frame.get_by_label("Visning", exact=True).select_option("level")
            assert ticks.all_text_contents() == scale

            open_indicator("1.4/2")
            assert download_rows(page, frame)[1][0] == "2010"
            switch = frame.locator(".series-navigation--switch")
            expect(switch.get_by_role("link", name="Föräldrapenning")).to_have_attribute("aria-current", "page")
            frame.get_by_role("link", name="VAB", exact=True).click()
            expect(frame.get_by_role("heading", name="Kvinnors andel av VAB")).to_be_visible()
            expect(switch.get_by_role("link", name="VAB", exact=True)).to_have_attribute("aria-current", "page")
            check_page(frame, "1.4/2/vab", width)
            assert download_rows(page, frame)[1][0] == "2017"
            frame.get_by_role("link", name="Föräldrapenning", exact=True).click()
            expect(frame.get_by_role("heading", name="Kvinnors andel av föräldrapenning")).to_be_visible()

            open_indicator("1.4/3")
            expect(frame.get_by_text("Kolada (N00957), Försäkringskassan", exact=False)).to_be_visible()
            ohalsa = json.loads((root / "1.4/3/data.json").read_text(encoding="utf-8"))
            # Mobilens sidopanel är dold. Kontrollera årsurval och export även där.
            year = frame.locator(".panel select")
            if width < 600:
                expect(frame.locator(".panel table")).to_be_hidden()
            expect(year).to_have_value(str(ohalsa["years"][-1]))
            year.select_option("2025", force=width < 600)
            assert dict(zip(frame.locator("tbody th").all_text_contents(),
                            frame.locator("tbody td").all_text_contents(), strict=True)) == {
                "Totalt": "25,5", "Män": "20,3", "Kvinnor": "31,3",
            }
            expect(frame.locator("tbody tr")).to_have_count(3)
            year.select_option("2023", force=width < 600)
            assert dict(zip(frame.locator("tbody th").all_text_contents(),
                            frame.locator("tbody td").all_text_contents(), strict=True)) == {
                "Totalt": "25,1", "Män": "20", "Kvinnor": "30,7",
            }

            frame.get_by_role("button", name="Filter", exact=True).click()
            comparison = frame.get_by_label("Jämför med")
            comparison.select_option("24")
            expect(frame.locator("tbody tr")).to_have_count(6)
            if width >= 600:
                expect(frame.get_by_role("button", name="Västerbottens län · Totalt")).to_be_visible()
            assert {row[1] for row in download_rows(page, frame)[1:]} == {"24", "25"}
            frame.get_by_role("button", name="Filter", exact=True).click()
            frame.get_by_label("Geografi").select_option("24")
            expect(comparison).to_have_value("")
            expect(frame.locator("tbody tr")).to_have_count(3)

            frame.get_by_label("Geografi").select_option("2506")
            frame.get_by_label("Kön").select_option("Kvinnor")
            year.select_option("2023", force=width < 600)
            expect(frame.locator("tbody td")).to_have_text("29,6")
            if not comparison.is_visible():
                frame.get_by_role("button", name="Filter", exact=True).click()
            comparison.select_option("2580")
            expect(frame.locator("tbody tr")).to_have_count(2)
            if width >= 600:
                expect(frame.get_by_role("button", name="Luleå", exact=True)).to_be_visible()
            rows = download_rows(page, frame)
            assert ["2023", "2506", "Arjeplog", "Kvinnor", "29,6"] in rows
            assert {row[1] for row in rows[1:]} == {"2506", "2580"}
            frame.get_by_role("button", name="Filter", exact=True).click()
            frame.get_by_role("button", name="Återställ urval").click()
            expect(frame.get_by_label("Geografi")).to_have_value("25")
            expect(comparison).to_have_value("")
            expect(frame.locator("tbody tr")).to_have_count(3)

            open_indicator("1.4/4")
            frame.get_by_role("button", name="Filter", exact=True).click()
            expect(frame.locator("tbody tr")).to_have_count(4)
            frame.get_by_label("Geografi").select_option("2506")
            frame.get_by_label("Kön").select_option("Kvinnor")
            frame.get_by_label("Jämför med", exact=True).select_option("")
            frame.locator(".panel select").select_option("2024", force=width < 600)
            expect(frame.locator("tbody td")).to_have_text("Saknas")
            assert ["2024", "2506", "Arjeplog", "Kvinnor", ""] in download_rows(page, frame)
            assert not errors, errors
            page.close()
        browser.close()
        print("Målbild 1.4 verifierad i 1400 och 390 px, inklusive iframe och CSV.")
finally:
    server.shutdown()
    server.server_close()
