# Harvest Compare

By Jeffrey Dyer

[Open the harvest chart](https://coolcode.ca/harvestcompare/)

<!-- coolcode:guide -->
Pin a spot near Langley on Crop maps and switch to Morris, Manitoba. Compare the two classifications in every shared year, then compare Saskatchewan and Alberta canola across two generations. See how much of the change in production came with differences in yield and harvested area.
<!-- /coolcode:guide -->

Choose a crop, two places and a measure. Tap or drag on the chart, use the year slider with the keyboard, or jump to a peak or the largest percentage fall between consecutive years in the displayed period. The range buttons count back from the most recent available year for either place. Latest pair jumps to the last year both have a figure. Select a name in the ranked table to replace one place. A crop or measure change can replace an unavailable choice with one that has data. The initial alternatives favour recent reporters with high production. Shuffle picks another crop.

Check the numbers shows the source identifiers and quality flags, the yield calculation and a linked table of every year. The CSV has both places, all available years, tonnes, hectares, calculated yields, source flags and attribution. Link to this year restores the choices against the latest saved edition. An official revision can change the value shown in a link. Earlier snapshots remain available in Git history.

[Compare Langley and Morris](https://coolcode.ca/harvestcompare/#view=fields&area=morris&cell=39040&mapYear=2025&pinArea=langley&pinCell=11880). Pin any sample to retain that spot while exploring the same map, another saved area or a custom query. The CSV includes both positions. Years lacking either classification are excluded from the match count. The match compares all map classes, including non-crop classes. Custom comparisons stay out of the URL.

## Generations

[Compare Saskatchewan and Alberta canola](https://coolcode.ca/harvestcompare/#view=generations&source=ca&crop=16&a=10&b=11&years=10&then=1990&now=2015). Use any two equal, nonoverlapping periods that fit the saved series. Try windows starting 25 years apart, or compare the first and last periods. Periods may have incomplete coverage. Open the year lists below each comparison and check the original flags in the annual input download.

For each place and period, keep years with a production observation and positive harvested hectares. Use those same observations for annual mean production, annual mean hectares and yield (total tonnes divided by total hectares). Changes are percentages of the earlier value. A zero starting value gives no percentage. Each metric uses a common bar scale across the selected places. These changes alone cannot identify a cause.

## Canadian crop maps

[Try the Langley map](https://coolcode.ca/harvestcompare/#view=fields&area=langley). Tap a sample, use the arrow keys or press Play to cycle through available years. Shift + an arrow moves ten cells. The opening sample favours changing classes inside areas with several adjacent samples of the same class. It is an example, not a random or representative sample. The search accepts a Canadian place name or a latitude and negative longitude. Change the width and recenter on a cell for a different area. Save history downloads the selected point, the inventory class and its source URL by year.

- [Agriculture and Agri-Food Canada Annual Crop Inventory](https://open.canada.ca/data/en/dataset/ba2645d5-4458-414d-b196-6303ac06c1c9) provides the [year-specific services](https://agriculture.canada.ca/imagery-images/rest/services/annual_crop_inventory) and [class legend](https://agriculture.canada.ca/atlas/data_donnees/annualCropInventory/supportdocument_documentdesupport/aci_crop_classifications_iac_classifications_des_cultures.csv). Adapted under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). No endorsement is implied.
- [Natural Resources Canada Geoname Service](https://natural-resources.canada.ca/maps-tools-publications/maps/geographical-names-canada/geoname-service-api) provides official place candidates from the Canadian Geographical Names Database. Requests use `https://geogratis.gc.ca/services/geoname/en/geonames.json` with a name and result count. Search coordinates refer to a place, often its centre. Move the marker outside developed areas to find crops.
- Each area samples the same 256 × 256 Web Mercator grid across years using nearest-neighbour classification, without applying a colour transformation. The field model checks 8-bit uncompressed TIFF dimensions, compression, extent and tiles before showing values. Width is approximate at the map centre. Sample spacing is distinct from sensor resolution. Selecting a smaller area cannot recover detail absent from the source. No-data, unavailable grids and unknown class codes remain distinct. Coverage varies by year, especially outside the Prairies in 2009 and 2010. A classified pixel is not a farm boundary or proof of a planting decision.
- The live view reads one small raster per inventory year, with at most three in flight, only on explicit custom map requests. Subsequent cell and year selections operate locally. The annual chart can be used without the live services.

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

The world list includes historical places, territories and regional totals. The Canadian list includes historical regional series. Aggregate entries can overlap, so they appear in the comparison controls and are excluded from the ranking. Area harvested can count the same land more than once for successive harvests. Crop year timing, coverage, varieties and methods can differ. Consult the original notes before interpreting changes. A missing amount remains unavailable. The evidence panel and CSV keep the original flags on partially reported years. For Statistics Canada, `x` means withheld for confidentiality, `F` means too unreliable to publish and `..` means unavailable for that period. FAOSTAT supplies its own flag key. If neither measure was reported, that place and year do not create an observation. A reported zero remains zero. Yield is a ratio of the two quantities calculated here only when hectares are positive and production is available. A relative comparison uses the lower figure as its denominator. With a zero denominator, a very small difference or a ratio over 1,000%, the page gives an absolute difference. Calculations use unrounded input values.

FAO. 2025. FAOSTAT: Crops and livestock products. [Accessed on 12 December 2026]. [FAOSTAT QCL](https://www.fao.org/faostat/en/#data/QCL). Licence: [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/). The subset, ratios and visualizations are adaptations. See [FAO statistical database terms](https://www.fao.org/contact-us/terms/db-terms-of-use/). No endorsement by FAO is implied.

Adapted from Statistics Canada, [table 32-10-0359-01](https://doi.org/10.25318/3210035901-eng), Estimated areas, yield, production, average farm price and total farm value of principal field crops, 1908–2026. This does not constitute an endorsement by Statistics Canada of this product. [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence).

These examples describe the initial edition. The current chart and export carry the edition and credits for each refresh. The [source index](web/data/index.json) records the publisher date, ZIP checksum, crop and area identifiers and quality flags. Each data file is keyed by place ID with rows of year, tonnes, harvested hectares, production flag and area flag. The [status file](web/data/status.json) gives the UTC check time and count of nonempty crop/place/year records. It counts each pair of measures once.

## Privacy

The annual charts, generation comparisons and saved map examples use local data from CoolCode. Their selections may appear in the link after the #. A submitted map name goes to Natural Resources Canada. Selecting a place, submitting coordinates or recentering sends the bounding box to Agriculture and Agri-Food Canada. These requests omit credentials and referrers. Custom map locations stay out of shared links. A history CSV includes sample coordinates and source URLs. Use public places. CoolCode supplies its shared search bar and [visit counter](https://coolcode.ca/about/#our-commitments). There is no advertising or sign-in.

## Expand or customize

To add a saved field area, append a record to `fields.examples` in `web/config.json` with a unique lowercase ID, name, latitude, longitude and map width in kilometres. For example, use `{"id":"winkler","name":"West of Winkler, MB","lat":49.18,"lon":-98.05,"km":8}`. Edit `fields.widths` to offer other widths between 1 and 128 km. A new example must have useful inventory coverage. The interactive search does not require a saved example.

The existing weekly refresh checks the official list of years, licence and legend, and downloads any new years for saved areas before publishing. Old rasters with the same request URL are retained with their original capture dates. To check the inventory independently run `node scripts/fields.mjs`. Set `RECHECK_FIELDS=1` to retrieve earlier grids again if the publisher revises them. Compare the outputs and run the tests before committing. Layer and legend data are stored in `web/data/fields*.json`. No additional secret, schedule or server component is required.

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
