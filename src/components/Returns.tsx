import { DataList, type Column } from "@/components/DataList";
import { Empty, Section, Signed, SubLabel } from "@/components/ui";
import { inr, month, pct, signedInr } from "@/lib/format";
import type { PnlMonth, PnlYear } from "@/lib/types";

const MONTH_COLUMNS: Column<PnlMonth>[] = [
  { label: "Month", cell: (m) => <span className="font-medium">{month(m.month)}</span> },
  { label: "P&L", primary: true, cell: (m) => <Signed value={m.pnl}>{signedInr(m.pnl)}</Signed> },
  { label: "Return", primary: true, cell: (m) => <Signed value={m.return_pct}>{pct(m.return_pct)}</Signed> },
  { label: "Realised", cell: (m) => <Signed value={m.realized}>{signedInr(m.realized)}</Signed> },
  { label: "Closed", cell: (m) => m.trades_closed },
  { label: "Winners", cell: (m) => m.winners },
];

const YEAR_COLUMNS: Column<PnlYear>[] = [
  { label: "Year", cell: (y) => <span className="font-medium">{y.year}</span> },
  { label: "P&L", primary: true, cell: (y) => <Signed value={y.pnl}>{signedInr(y.pnl)}</Signed> },
  { label: "Return", primary: true, cell: (y) => <Signed value={y.return_pct}>{pct(y.return_pct)}</Signed> },
  { label: "End equity", cell: (y) => inr(y.equity_end) },
  { label: "Closed", cell: (y) => y.trades_closed },
];

/** The book's monthly and yearly P&L, as stored in the strategy's v_pnl_* views. */
export function Returns({ monthly, yearly }: { monthly: PnlMonth[]; yearly: PnlYear[] }) {
  return (
    <Section title="Returns" id="returns">
      {monthly.length === 0 && yearly.length === 0 ? (
        <Empty>No completed months yet</Empty>
      ) : (
        <div className="space-y-5">
          <div>
            <SubLabel>By month</SubLabel>
            <div className="mt-2">
              <DataList rows={monthly} columns={MONTH_COLUMNS} rowKey={(m) => m.month} />
            </div>
          </div>
          <div>
            <SubLabel>By year</SubLabel>
            <div className="mt-2">
              <DataList rows={yearly} columns={YEAR_COLUMNS} rowKey={(y) => y.year} />
            </div>
          </div>
        </div>
      )}
    </Section>
  );
}
