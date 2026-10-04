CREATE OR REPLACE FUNCTION public.claim_day(_colony_id uuid, _date date)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_member(_colony_id) THEN RAISE EXCEPTION 'No perteneces a esta colonia'; END IF;
  IF _date < current_date THEN RAISE EXCEPTION 'No puedes apuntarte a un día pasado'; END IF;
  IF EXISTS (SELECT 1 FROM shifts WHERE colony_id=_colony_id AND date=_date AND status <> 'cancelled') THEN
    RAISE EXCEPTION 'Este día ya tiene un turno';
  END IF;
  INSERT INTO shifts (colony_id, date, volunteer_id, original_volunteer_id)
  VALUES (_colony_id, _date, auth.uid(), auth.uid()) RETURNING id INTO _id;
  RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.claim_day(uuid, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_day(uuid, date) TO authenticated;