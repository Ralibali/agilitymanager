-- The public calendar and saved detail links read the official SHoK feed.
-- SELECT is already granted to anon; only its missing row policy is added.
-- Keep past/inactive source rows readable so existing favourites and URLs work.
-- Other sources and the existing authenticated/write policies remain unchanged.
CREATE POLICY "Public can view official SHoK competitions"
  ON public.hoopers_competitions
  FOR SELECT TO anon
  USING (source_url = 'https://shoktavling.se/?page=kalender');
