import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function flattenZones(
  nodes: Array<{ _id: string; name: string; children?: unknown[] }>,
  prefix = '',
): Array<{ _id: string; label: string }> {
  const result: Array<{ _id: string; label: string }> = [];
  for (const node of nodes) {
    const label = prefix ? `${prefix} / ${node.name}` : node.name;
    result.push({ _id: node._id, label });
    if (node.children?.length) {
      result.push(
        ...flattenZones(
          node.children as Array<{ _id: string; name: string; children?: unknown[] }>,
          label,
        ),
      );
    }
  }
  return result;
}
