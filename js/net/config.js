// Online settings. Paste your Supabase project's URL and anon (public) key here.
// Both are safe to publish: the database rules in supabase/schema.sql are what protect the data.
// Leave them empty and the game runs fully offline with the Online screen switched off.
export const SUPABASE = {
  url: 'https://cjgcbmqgoijaprrwykgz.supabase.co',
  anonKey: 'sb_publishable_hIPajFsHfoY0JpPxIJ50og_xb53QIED',
};

export const NET = {
  library: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm',
  syncMs: 120_000,          // cloud save and profile push interval
  feedItems: ['star_sapphire', 'gleaming_egg', 'dragon_egg_fire', 'dragon_egg_frost', 'dragon_egg_arcane', 'dragon_egg_nature', 'dragon_egg_shadow'],
};
