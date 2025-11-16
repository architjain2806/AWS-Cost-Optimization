import { parse } from 'csv-parse';

export const parseAwsCostCsv = async (buffer) => {
  // Handles large AWS billing CSVs efficiently as a stream
  return new Promise((resolve, reject) => {
    const records = [];
    parse(buffer, {
      columns: true,
      skip_empty_lines: true
    })
      .on('readable', function () {
        let r;
        while ((r = this.read()) !== null) records.push(r);
      })
      .on('error', reject)
      .on('end', () => {
        // Normalize the fields we care about. AWS CSV columns vary by report type.
        const normalized = records.map((r) => {
          const cost =
            Number(r.NetUnblendedCost ?? r.UnblendedCost ?? r.Cost ?? 0) || 0;

          const start =
            r.UsageStartDate || r.UsageStartTime || r.UsageStart || r.StartTime;
          const end =
            r.UsageEndDate || r.UsageEndTime || r.UsageEnd || r.EndTime;

          return {
            invoiceId: r.InvoiceId || r.Bill_InvoiceId || r.InvoiceID || null,
            usageStartDate: start ? new Date(start) : null,
            usageEndDate: end ? new Date(end) : null,
            service: r.ProductName || r.Service || r.lineItem_ProductCode || r.ProductCode || 'Unknown',
            usageType: r.UsageType || r.lineItem_UsageType || r.Usage || '',
            region: r.Region || r.AvailabilityZone || r.lineItem_UsageRegion || '',
            resourceId: r.ResourceId || r.Resource || r.lineItem_ResourceId || '',
            cost,
            currency: r.CurrencyCode || r.BillingCurrency || 'USD',
            tags: Object.fromEntries(
              Object.entries(r).filter(([k]) => k.startsWith('user:') || k.startsWith('Tag_'))
            )
          };
        });
        resolve(normalized);
      });
  });
};
