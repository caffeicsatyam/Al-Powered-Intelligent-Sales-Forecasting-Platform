import type { SalesRecordCreatePayload } from "../types/sales";

interface SampleDealTemplate {
  monthsAgo: number;
  day: number;
  amount: number;
  salesperson_name: string;
  description: string;
}

const SAMPLE_DEAL_TEMPLATES: readonly SampleDealTemplate[] = [
  {
    monthsAgo: 5,
    day: 14,
    amount: 32500,
    salesperson_name: "Priya Sharma",
    description: "NovaTech workflow automation annual license",
  },
  {
    monthsAgo: 4,
    day: 9,
    amount: 28000,
    salesperson_name: "Arjun Mehta",
    description: "GreenLeaf European dispatch expansion",
  },
  {
    monthsAgo: 4,
    day: 22,
    amount: 19500,
    salesperson_name: "Maya Lin",
    description: "BrightPath adaptive analytics pilot",
  },
  {
    monthsAgo: 3,
    day: 11,
    amount: 48000,
    salesperson_name: "Priya Sharma",
    description: "Meridian Health HIPAA scheduling platform",
  },
  {
    monthsAgo: 2,
    day: 6,
    amount: 34000,
    salesperson_name: "Arjun Mehta",
    description: "Atlas Financial KYC automation tier",
  },
  {
    monthsAgo: 2,
    day: 19,
    amount: 26500,
    salesperson_name: "Samir Patel",
    description: "Mid-market telemetry add-on",
  },
  {
    monthsAgo: 1,
    day: 12,
    amount: 64000,
    salesperson_name: "Priya Sharma",
    description: "Polaris Manufacturing predictive maintenance suite",
  },
  {
    monthsAgo: 0,
    day: 3,
    amount: 46000,
    salesperson_name: "Arjun Mehta",
    description: "Enterprise renewal + multi-region seats",
  },
  {
    monthsAgo: 0,
    day: 9,
    amount: 31000,
    salesperson_name: "Maya Lin",
    description: "Q4 compliance reporting rollout",
  },
];

function formatLocalYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildSampleSalesRecords(
  referenceDate: Date = new Date()
): SalesRecordCreatePayload[] {
  const maxSafeDay = Math.max(
    1,
    Math.min(referenceDate.getDate(), referenceDate.getUTCDate())
  );
  const currentMonthYear = referenceDate.getFullYear();
  const currentMonthIndex = referenceDate.getMonth();

  return SAMPLE_DEAL_TEMPLATES.map((template, idx) => {
    let day = template.day;
    if (template.monthsAgo === 0) {
      // Keep current-month deals on or before today so relative 30d/90d filters match immediately.
      const offset = idx === SAMPLE_DEAL_TEMPLATES.length - 1 ? 0 : 1;
      day = Math.max(1, Math.min(template.day, maxSafeDay - offset));
    }

    const saleDate = new Date(
      currentMonthYear,
      currentMonthIndex - template.monthsAgo,
      day
    );

    return {
      sale_date: formatLocalYmd(saleDate),
      amount: template.amount,
      salesperson_name: template.salesperson_name,
      description: template.description,
    };
  });
}

export const SAMPLE_SALES_RECORDS: SalesRecordCreatePayload[] =
  buildSampleSalesRecords();
