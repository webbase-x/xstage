create function public.lao_save_assessment_bundle(
  p_book_id uuid, p_scores jsonb, p_outcomes jsonb, p_note text, p_action text
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $smis$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_book_id is null or p_action is null or p_action not in ('draft','submit')
     or pg_catalog.jsonb_typeof(p_scores) is distinct from 'array'
     or pg_catalog.jsonb_typeof(p_outcomes) is distinct from 'array' then
    raise exception 'ข้อมูลสมุดวัดผลไม่ครบถ้วน';
  end if;
  -- Both existing functions validate the actor and lock the same book.
  -- Run outcomes first because submitting the book locks it against edits.
  if pg_catalog.jsonb_array_length(p_outcomes)>0 then
    perform public.lao_save_assessment_outcomes(p_book_id,p_outcomes);
  end if;
  return public.lao_save_assessment_book(p_book_id,p_scores,p_note,p_action);
end;
$smis$;
revoke execute on function public.lao_save_assessment_bundle(uuid,jsonb,jsonb,text,text) from public, anon, service_role;
grant execute on function public.lao_save_assessment_bundle(uuid,jsonb,jsonb,text,text) to authenticated;
notify pgrst, 'reload schema';
