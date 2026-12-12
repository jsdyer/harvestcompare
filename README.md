# Harvest Compare

By Jeffrey Dyer

[Open the harvest chart](https://coolcode.ca/harvestcompare/)

<!-- coolcode:guide -->
Compare Canadian and British wheat in 2024. Canada grew more wheat, while the United Kingdom harvested more tonnes per hectare. Switch to Canada to explore provinces, then tap a peak or a steep decline to inspect the year.
<!-- /coolcode:guide -->

Choose a crop, two places and a measure. Tap or drag on the chart, use the year slider with the keyboard, or jump to a peak or the largest percentage fall between consecutive years in the displayed period. The range buttons count back from the most recent available year for either place. Latest pair jumps to the last year both have a figure. Select a name in the ranked table to replace one place. A crop or measure change can replace an unavailable choice with one that has data. The initial alternatives favour recent reporters with high production. Shuffle picks another crop.

Check the numbers shows the source identifiers and quality flags, the yield calculation and a linked table of every year. The CSV has both places, all available years, tonnes, hectares, calculated yields, source flags and attribution. Link to this year restores the choices against the latest saved edition. An official revision can change the value shown in a link. Earlier snapshots remain available in Git history.

## Examples

- [Canada and the United Kingdom, 2024 wheat](https://coolcode.ca/harvestcompare/#source=fao&crop=15&a=33&b=229&metric=yield&year=2024). The December 2025 FAOSTAT edition gives 35,938,839 tonnes ÷ 10,652,000 harvested hectares ≈ 3.37 t/ha for Canada. For the United Kingdom, 11,146,000 tonnes ÷ 1,530,771 hectares ≈ 7.28 t/ha. Compare production and area to see how the order changes.
- [Canola in Saskatchewan and Alberta](https://coolcode.ca/harvestcompare/#source=ca&crop=16&a=10&b=11&metric=production&year=2026). In the 4 December 2026 release, coordinate 10.19.16 gives 11,648,825 tonnes in Saskatchewan. The denominator for yield comes from 10.17.16.
- [Cocoa area in Ghana and Côte d’Ivoire](https://coolcode.ca/harvestcompare/#source=fao&crop=661&a=81&b=107&metric=area&year=2024). Check the flags to see where FAO reports imputed values.

## Sources and reuse

No registration or API keys are needed. The [collection script](scripts/refresh.py) reads two independent sources. Crop and geography codes apply only within each source. We keep all available reported years with a production or harvested area amount for crops that have harvested hectares. Source-derived filters and time spans vary by crop and measure.

| Source | Discovery and original data | Keys and units |
| --- | --- | --- |
| World | [FAOSTAT bulk catalogue](https://bulks-faostat.fao.org/production/datasets_E.json), DatasetCode QCL, [normalized archive](https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_\(Normalized\).zip) | Area Code, Item Code, Year, Element Code 5510 (tonnes) or 5312 (hectares). Crop groups with CPC codes beginning F and non-crop products are omitted. |
| Canada | Statistics Canada Web Data Service [full table discovery](https://www150.statcan.gc.ca/t1/wds/rest/getFullTableDownloadCSV/32100359/en), getCubeMetadata for 32100359, [full archive](https://www150.statcan.gc.ca/n1/tbl/csv/32100359-eng.zip) | In 32100359.csv, REF_DATE and COORDINATE. The three numbers represent geography, harvest disposition (19 metric tonnes or 17 harvested hectares), and crop. Only original metric units are used. |

The world list includes historical places, territories and regional totals. The Canadian list includes historical regional series. Aggregate entries can overlap, so they appear in the comparison controls and are excluded from the ranking. Area harvested can count the same land more than once for successive harvests. Crop year timing, coverage, varieties and methods can differ. Consult the original notes before interpreting changes. A missing amount remains unavailable. A reported zero remains zero. Yield is a ratio of the two quantities calculated here only when hectares are positive and production is available. A relative comparison uses the lower figure as its denominator. With a zero denominator, a very small difference or a ratio over 1,000%, the page gives an absolute difference. Calculations use unrounded input values.

FAO. 2025. FAOSTAT: Crops and livestock products. [Accessed on 12 December 2026]. [FAOSTAT QCL](https://www.fao.org/faostat/en/#data/QCL). Licence: [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/). The subset, ratios and visualizations are adaptations. See [FAO statistical database terms](https://www.fao.org/contact-us/terms/db-terms-of-use/). No endorsement by FAO is implied.

Adapted from Statistics Canada, [table 32-10-0359-01](https://doi.org/10.25318/3210035901-eng), Estimated areas, yield, production, average farm price and total farm value of principal field crops, 1908–2026. This does not constitute an endorsement by Statistics Canada of this product. [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence).

These examples describe the initial edition. The current chart and export carry the edition and credits for each refresh. The [source index](web/data/index.json) records the publisher date, ZIP checksum, crop and area identifiers and quality flags. Each data file is keyed by place ID with rows of year, tonnes, harvested hectares, production flag and area flag. The [status file](web/data/status.json) gives the UTC check time and count of nonempty crop/place/year records. It counts each pair of measures once.

## Privacy

The browser downloads the crop file from CoolCode. Place searches stay in the tab. Choices in the URL fragment are included in links you share. No API calls to publishers originate from the browser unless you follow a source link. CoolCode supplies its shared search bar and [visit counter](https://coolcode.ca/about/#our-commitments). There is no advertising or sign-in.

## Expand or customize

New crops or places in the same source tables appear automatically. To add a starting comparison, open [web/config.json](web/config.json) and append an object to examples using the source, crop ID, and two place IDs from [web/data/index.json](web/data/index.json). Use a metric of yield, production or area. For example, add this entry for maize in Brazil and the US.

```json
{"label":"Maize · Brazil & US","source":"fao","crop":"56","a":"21","b":"231","metric":"production"}
```

The first example starts the tool. The first example for each source sets its opening pair. Edit ranges for additional recent-year windows or shortNames for display abbreviations. Only use places with observations in the selected crop file. Run the tests below. No refresh is necessary for a new starting comparison. A changed provider schema or definition requires a reviewed change to the collector and tests before replacing saved data.

Python 3.12+, curl and Node 24 are sufficient for collection and offline builds. Run these commands at the repository root.

```sh
# Optional online refresh
python3 scripts/refresh.py
# Offline checks and preview
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

For browser tests, install the test dependency with `python3 -m pip install -r tests/browser-requirements.txt`, then `python3 -m playwright install chromium` and `python3 tests/browser_smoke.py`. For an installed Chromium binary set CHROMIUM_PATH to its absolute path.

Commit reviewed source and web/data changes and push to main. Keep dist out of Git. The Pages workflow runs the tests, builds and checks the browser before publishing. Refresh harvest records runs Mondays at 11:39 UTC and can also run from Actions → Refresh harvest records → Run workflow on main. It stages both sources, rejects bad measurements, changed units, duplicate keys and major coverage regressions, commits the result and dispatches Pages. Any failure leaves the previous deployment in place. A stale warning appears after ten days. Inspect the workflow before changing the thresholds.

The separate schedule guard manages the refresh workflow and itself. If the workflow name changes, regenerate with `python3 scripts/add_schedule_guard.py --repository jsdyer/harvestcompare .github/workflows/refresh.yml`. The hub watchdog should use the status file's checked_at timestamp, ten-day tolerance and collection step Refresh annual crop records. Follow the [CoolCode release checklist](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) for changes to the record, schedule or guide.
