-- =============================================================================
-- Stop naming the founder on the public site.
-- Rewrites the founder sentence in the About text and the AI summary where the
-- stored copy still has it; every other admin edit is kept as stored.
-- =============================================================================

update site_settings set
  about = case
    when about->>'body' like '%The studio was founded by developer Victor Abah and builds on%' then jsonb_set(
      about,
      '{body}',
      to_jsonb(replace(about->>'body', 'The studio was founded by developer Victor Abah and builds on', 'The studio builds on'))
    )
    else about
  end,
  seo = case
    when seo->>'aiSummary' like '%The studio was founded by developer Victor Abah, who brings 6+ years%' then jsonb_set(
      seo,
      '{aiSummary}',
      to_jsonb(replace(seo->>'aiSummary', 'The studio was founded by developer Victor Abah, who brings 6+ years', 'The team brings 6+ years'))
    )
    else seo
  end,
  updated_at = now()
where id = 1;
