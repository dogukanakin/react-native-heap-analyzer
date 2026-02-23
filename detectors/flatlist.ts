/**
 * FlatList Pagination Leak Detector
 * Identifies paginated FlatList data not cleared when navigating away
 */

import { MemoryAnomaly } from '../types';
import { BaseDetector } from './base-detector';

export class FlatListDetector extends BaseDetector {
  detect(): MemoryAnomaly[] {
    const anomalies: MemoryAnomaly[] = [];

    // Look for Array nodes matching financial data patterns
    const dataPatterns = [
      /Invoice|BankAccount|Document|Expense|Purchase|Receipt|Waybill/i,
      /\[\w+\d+\]/, // Array with indexed items like [BankAccount#1]
    ];

    const suspectArrays = this.findNodesByType('Array').filter((node) =>
      dataPatterns.some((pattern) =>
        typeof pattern === 'string' ? node.name.includes(pattern) : pattern.test(node.name)
      )
    );

    for (const node of suspectArrays) {
      const retainedSize = this.getRetainedSize(node.index);
      const selfSize = node.selfSize;

      // Pattern: If retained_size >> self_size, indicates parent holding old data
      if (retainedSize > selfSize * 10 && retainedSize > 10_000_000) {
        anomalies.push(
          this.createAnomaly(
            'FlatListPaginationRetention',
            retainedSize > 30_000_000 ? 'critical' : 'high',
            node.index,
            `Paginated "${node.name}" list retains ${(retainedSize / 1024 / 1024).toFixed(2)}MB. ` +
            `Bank accounts (pageSize: 15) or documents (pageSize: 20) accumulate across navigation. ` +
            `Recommendation: Clear React Query cache on tab change, or add useFocusEffect hook to reset list on return. ` +
            `File: /app/(financial)/bank/index.tsx, /app/(documents)/inbox.tsx`
          )
        );
        break; // Avoid duplicate reports
      }
    }

    // Look for repeated list item types
    const invoiceItems = this.findNodeByName(/Invoice/i);
    const accountItems = this.findNodeByName(/BankAccount/i);
    const documentItems = this.findNodeByName(/Document/i);

    const checkForRepeatedItems = (items: any[], name: string, expectedPerPage: number) => {
      if (items.length > expectedPerPage * 3) {
        // 3+ pages worth
        const totalSize = items.reduce((sum, n) => sum + this.getRetainedSize(n.index), 0);
        if (totalSize > 5_000_000) {
          anomalies.push(
            this.createAnomaly(
              'FlatListItemAccumulation',
              'high',
              items[0].index,
              `${items.length} "${name}" items (${(totalSize / 1024 / 1024).toFixed(2)}MB) suggest ` +
              `missing key prop or inefficient list rendering. Check for missing key={item.id} in FlatList renderItem.`
            )
          );
        }
      }
    };

    if (invoiceItems.length > 50) checkForRepeatedItems(invoiceItems, 'Invoice', 20);
    if (accountItems.length > 50) checkForRepeatedItems(accountItems, 'BankAccount', 15);
    if (documentItems.length > 50) checkForRepeatedItems(documentItems, 'Document', 20);

    return anomalies;
  }
}
