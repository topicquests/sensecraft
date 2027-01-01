import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ibis_node_type_list } from '@/enums';
import { ibis_node_icon } from '@/stores/conversation';

describe('ibis_node_icon', () => {
  it.each(ibis_node_type_list)('has both icon files for %s', (node_type) => {
    for (const small of [true, false]) {
      const icon = ibis_node_icon(node_type, small);
      expect(icon).not.toBe('');
      expect(existsSync(join(process.cwd(), 'public', icon))).toBe(true);
    }
  });
});
