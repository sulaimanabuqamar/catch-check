// Every rule shown in the app points to one of these sources.
// "opened" = the date this project last opened the source and read the rule off it.

export type Source = {
  id: string;
  title: string;
  publisher: string;
  url: string;
  published: string; // as printed on/with the source
  opened: string; // YYYY-MM-DD
};

export const SOURCES: Record<string, Source> = {
  "ead-factsheet-2023": {
    id: "ead-factsheet-2023",
    title: "2023 Recreational Fishing factsheet (EAD Decision No. 4 of 2023)",
    publisher: "Environment Agency – Abu Dhabi (EAD)",
    url: "https://www.ead.gov.ae/-/media/Project/EAD/EAD/Documents/KnowledgeHub/Resources-and-Materials/EN-Recreational-Fishing-Factsheet-2023.pdf",
    published: "2023",
    opened: "2026-12-09",
  },
  "md-580-2015": {
    id: "md-580-2015",
    title:
      "Minimum lengths of fish allowed to catch and market, according to Ministerial Decree No. 580 for the year 2015",
    publisher: "UAE Ministry of Climate Change & Environment (MOCCAE)",
    url: "https://moccae.gov.ae/assets/c31a563b/fish_lengths_poster.pdf.aspx",
    published: "Decree of 2015 (poster undated)",
    opened: "2026-12-09",
  },
  "ittihad-2025-names": {
    id: "ittihad-2025-names",
    title: "13 safe recreational fishing sites in Abu Dhabi (Arabic names of the 24 limited species)",
    publisher: "Al Ittihad",
    url: "https://www.aletihad.ae/news/%D8%A7%D9%84%D8%A5%D9%85%D8%A7%D8%B1%D8%A7%D8%AA/4594485/13-%D9%85%D9%88%D9%82%D8%B9%D8%A7-%D8%A2%D9%85%D9%86%D8%A7-%D9%84%D9%84%D8%B5%D9%8A%D8%AF-%D8%A7%D9%84%D8%AA%D8%B1%D9%81%D9%8A%D9%87%D9%8A-%D9%81%D9%8A-%D8%A3%D8%A8%D9%88%D8%B8%D8%A8%D9%8A",
    published: "2025-08-01",
    opened: "2026-12-09",
  },
  "ead-74-75-2026": {
    id: "ead-74-75-2026",
    title:
      "EAD implements Ministerial Decisions No. 74 and 75 of 2026 (breeding-season rule cancelled; Badah allowed for the rest of 2026)",
    publisher: "Abu Dhabi Media Office",
    url: "https://www.mediaoffice.abudhabi/en/environment/under-directives-of-hamdan-bin-zayed-environment-agency-abu-dhabi-implements-ministerial-decisions-reshaping-emirates-fishing-regulations-for-2026/",
    published: "2026-04-27",
    opened: "2026-12-09",
  },
  "uae-fishing-practices": {
    id: "uae-fishing-practices",
    title: "Regulating fishing practices (lists Ministerial Decree No. 135 of 2017 banning Badah in Abu Dhabi)",
    publisher: "UAE Government portal (u.ae)",
    url: "https://u.ae/en/information-and-services/environment-and-energy/animal-welfare/regulating-fishing-practices",
    published: "undated web page",
    opened: "2026-12-09",
  },
  "ead-decision-4-2023": {
    id: "ead-decision-4-2023",
    title: "EAD issues decision to regulate recreational fishing (Decision No. 4 of 2023): catch report after each trip",
    publisher: "Abu Dhabi Media Office",
    url: "https://www.mediaoffice.abudhabi/en/environment/environment-agency-abu-dhabi-issues-decision-to-regulate-recreational-fishing-and-fishing-competitions-in-the-emirate/",
    published: "2023-06-13",
    opened: "2026-12-09",
  },
};

export const RULES_LAST_CHECKED = "2026-12-09";
