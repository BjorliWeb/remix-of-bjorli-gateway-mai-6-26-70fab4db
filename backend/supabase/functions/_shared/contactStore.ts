import type { ContactStore } from './contact.ts';
import { adminClient } from './db.ts';

export function contactStore(): ContactStore {
  const db = adminClient();
  const table = () => db.from('contact_messages');
  const must = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
  };
  return {
    async add(input) {
      const result = await table().insert(input).select('id').single();
      must(result);
      return result.data!.id;
    },
    async claim(id) {
      const result = await db.rpc('claim_contact_alerts', { p_id: id ?? null });
      must(result);
      return result.data ?? [];
    },
    async alerted(id) {
      must(await table().update({ alerted_at: new Date().toISOString(), alert_error: null }).eq('id', id));
    },
    async failed(id, error) {
      must(await table().update({ alert_error: error.slice(0, 300) }).eq('id', id));
    },
  };
}
