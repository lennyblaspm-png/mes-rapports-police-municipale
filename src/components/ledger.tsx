import Link from "next/link";
import { formatShort } from "@/lib/dates";
import { KINDS, STATUS_LABEL } from "@/lib/reports/kinds";
import type { ReportListItem } from "@/lib/reports/store";
import type { Status } from "@/lib/reports/types";

export function StatusMark({ status }: { status: Status }) {
  return (
    <span className="mention" data-status={status}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Une ligne par rapport, sur la réglure d'un registre papier. */
export function Ledger({ items, showAgent }: { items: ReportListItem[]; showAgent: boolean }) {
  return (
    <ul className="registre">
      {items.map((item) => (
        <li key={item.id} className="ligne feuille" data-kind={item.kind}>
          <div>
            <Link
              href={`/rapports/${item.id}`}
              className="numero text-[1.375rem] leading-none after:absolute after:inset-0"
            >
              {item.reference}
            </Link>
            <p className="hidden leading-tight min-[52rem]:block">{KINDS[item.kind].short}</p>
          </div>
          <div className="order-last col-span-2 min-w-0 min-[52rem]:order-none min-[52rem]:col-span-1">
            <p className="line-clamp-2 leading-snug font-semibold">{item.summary}</p>
            <p className="text-encre-douce">
              {showAgent && (
                <>
                  {item.agentName}, RIO {item.rio}
                </>
              )}
              <span className="min-[52rem]:hidden">
                {showAgent && <br />}
                {formatShort(item.occurredAt)}
              </span>
            </p>
          </div>
          <p className="hidden text-encre-douce min-[52rem]:block">
            {formatShort(item.occurredAt)}
          </p>
          <div className="min-[52rem]:text-right">
            <StatusMark status={item.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}
