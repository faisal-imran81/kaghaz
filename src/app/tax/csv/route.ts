import { NextResponse, type NextRequest } from "next/server";
import { toIsoDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { statementCsv } from "@/lib/tax/csv";
import { loadTaxBills } from "@/lib/tax/load";
import { buildStatement } from "@/lib/tax/statement";
import { parseTaxYear } from "@/lib/tax/tax-year";

/** The tax statement for one year as a spreadsheet file. */
export async function GET(request: NextRequest) {
  const taxYear = parseTaxYear(request.nextUrl.searchParams.get("year") ?? undefined);
  if (!taxYear) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return new NextResponse("Sign in first", { status: 401 });

  const bills = await loadTaxBills(supabase);
  if (!bills) return new NextResponse("Could not load your bills", { status: 500 });

  const csv = statementCsv(buildStatement(bills, taxYear, toIsoDate(new Date())));
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kaghaz-tax-year-${taxYear}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
