
DROP POLICY IF EXISTS "Anyone can subscribe" ON public.email_subscribers;

CREATE POLICY "Anyone can subscribe with valid email"
  ON public.email_subscribers FOR INSERT
  WITH CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');
