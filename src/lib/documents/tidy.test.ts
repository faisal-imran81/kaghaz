import { describe, expect, it } from "vitest";
import { tidyName, tidyPeriod } from "./tidy";

describe("tidyName", () => {
  it("puts a name printed in capitals in ordinary case", () => {
    expect(tidyName("LAHORE ELECTRIC SUPPLY COMPANY")).toBe(
      "Lahore Electric Supply Company",
    );
    expect(tidyName("UNIVERSITY OF THE PUNJAB")).toBe("University of the Punjab");
    expect(tidyName("K-ELECTRIC LIMITED")).toBe("K-Electric Limited");
  });

  it("keeps short company names and abbreviations", () => {
    expect(tidyName("LESCO")).toBe("LESCO");
    expect(tidyName("SUI NORTHERN GAS PIPELINES (SNGPL)")).toBe(
      "Sui Northern Gas Pipelines (SNGPL)",
    );
    expect(tidyName("PTCL BROADBAND")).toBe("PTCL Broadband");
  });

  it("keeps abbreviations inside a longer name, with vowels or in brackets", () => {
    expect(tidyName("UNIVERSITY OF ENGINEERING AND TECHNOLOGY (UET)")).toBe(
      "University of Engineering and Technology (UET)",
    );
    expect(tidyName("LESCO LAHORE")).toBe("LESCO Lahore");
    expect(tidyName("COMSATS UNIVERSITY ISLAMABAD")).toBe("COMSATS University Islamabad");
    expect(tidyName('"NATIONAL" BANK')).toBe('"National" Bank');
  });

  it("leaves names that already use lower case alone", () => {
    expect(tidyName("Nayatel  Pvt Ltd")).toBe("Nayatel Pvt Ltd");
  });
});

describe("tidyPeriod", () => {
  it("writes a printed month out in full", () => {
    expect(tidyPeriod("DEC 26")).toBe("December 2026");
    expect(tidyPeriod("NOV-2026")).toBe("November 2026");
    expect(tidyPeriod("Nov 2026")).toBe("November 2026");
  });

  it("names a term by its season and year", () => {
    expect(tidyPeriod("DATE SHEET FINAL EXAMINATION FALL 2026")).toBe("Fall 2026");
    expect(tidyPeriod("SPRING-2027")).toBe("Spring 2027");
  });

  it("keeps a range of months or dates as printed, in ordinary case", () => {
    expect(tidyPeriod("05-NOV-2026 TO 04-DEC-2026")).toBe("05-Nov-2026 to 04-Dec-2026");
    expect(tidyPeriod("NOV-DEC 2026")).toBe("Nov-Dec 2026");
    expect(tidyPeriod("Nov 2026 - Dec 2026")).toBe("Nov 2026 - Dec 2026");
    expect(tidyPeriod("05.11.2026-04.12.2026")).toBe("05.11.2026-04.12.2026");
  });

  it("reads a month written as numbers", () => {
    expect(tidyPeriod("11/2026")).toBe("November 2026");
    expect(tidyPeriod("BILL MONTH NOV 26")).toBe("November 2026");
  });

  it("keeps anything it cannot read", () => {
    expect(tidyPeriod("2nd quarter")).toBe("2nd quarter");
  });
});
