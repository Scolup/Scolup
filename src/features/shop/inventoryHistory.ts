export const INVENTORY_USAGE_PREFIX = "inventory-used:"

export type InventoryKind = "color" | "theme" | "accessory"
export type InventoryHistory = Record<string, number>

export function inventoryUsageKey(kind: InventoryKind, value: string): string {
  return `${INVENTORY_USAGE_PREFIX}${kind}:${value}`
}
