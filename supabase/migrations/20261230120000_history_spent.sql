-- 成長の履歴に「消費した予算・余暇」を書けるようにする（PLが手で入れる。自動では数えない）
-- シートの残予算・残余暇は「任務歴の獲得 − 成長の履歴の消費」。台帳で検索できるよう、消費の合計を sheets.data.spent_total に写す
-- 既存の行は変わらない（新しい列は空のまま）

alter table public.sheet_history
  add column if not exists spent_budget integer,
  add column if not exists spent_leisure integer;
alter table public.sheet_history drop constraint if exists sheet_history_spent_check;
alter table public.sheet_history add constraint sheet_history_spent_check
  check ((spent_budget is null or spent_budget between -9999 and 9999) and (spent_leisure is null or spent_leisure between -9999 and 9999));
-- 持ち主が直せるのは、これまでのメモと日付に加えて消費の2つ（行の制限「自分の履歴のメモと日付を直せる」はそのまま）
grant update (spent_budget, spent_leisure) on public.sheet_history to authenticated;

-- シートを保存するたびに、消費の合計を履歴から数え直して data.spent_total に入れる（画面から送られた値は使わない）
create or replace function public.sheets_spent_total()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare tot jsonb;
begin
  select case when count(*) = 0 then null
              else jsonb_build_object('budget', coalesce(sum(h.spent_budget), 0), 'leisure', coalesce(sum(h.spent_leisure), 0)) end
    into tot
    from public.sheet_history h
    where h.sheet_id = new.id and (h.spent_budget is not null or h.spent_leisure is not null);
  new.data := case when tot is null then coalesce(new.data, '{}'::jsonb) - 'spent_total'
                   else jsonb_set(coalesce(new.data, '{}'::jsonb), '{spent_total}', tot) end;
  return new;
end $function$;
drop trigger if exists sheets_spent on public.sheets;
create trigger sheets_spent before insert or update on public.sheets
  for each row execute function public.sheets_spent_total();

-- 履歴の消費を直した・記録を消したときは、シートの合計も直す
create or replace function public.sheet_history_spent_sync()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  update public.sheets set data = data where id = coalesce(new.sheet_id, old.sheet_id);
  return null;
end $function$;
-- 新しい記録は消費が空なので数え直さない。消費の入った記録を消したときと、消費を直したときだけ
drop trigger if exists sheet_history_spent on public.sheet_history;
drop trigger if exists sheet_history_spent_del on public.sheet_history;
create trigger sheet_history_spent after update of spent_budget, spent_leisure on public.sheet_history
  for each row when (old.spent_budget is distinct from new.spent_budget or old.spent_leisure is distinct from new.spent_leisure)
  execute function public.sheet_history_spent_sync();
create trigger sheet_history_spent_del after delete on public.sheet_history
  for each row when (old.spent_budget is not null or old.spent_leisure is not null)
  execute function public.sheet_history_spent_sync();

-- 成長の履歴の記録づくり：
--   spent_total は履歴に残さない／消費を書いた記録には、10分以内の保存をまとめない／古い記録を200件で消すときも、消費を書いた記録は残す
create or replace function public.sheet_history_log()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  skip text[] := array['lock','vis','avatar_urls','alternate_form_url','played_scenarios','hidden_allies','is_sample','is_initial','tags','spent_total'];
  texts text[] := array['background','background_sections'];
  k text; b jsonb := '{}'; a jsonb := '{}'; ed text[] := '{}';
  last public.sheet_history;
begin
  for k in select distinct x from (select jsonb_object_keys(coalesce(old.data,'{}')) x union select jsonb_object_keys(coalesce(new.data,'{}'))) t loop
    continue when k = any(skip);
    if (old.data -> k) is distinct from (new.data -> k) then
      if k = any(texts) then ed := ed || k;
      else
        b := b || jsonb_build_object(k, coalesce(old.data -> k, 'null'::jsonb));
        a := a || jsonb_build_object(k, coalesce(new.data -> k, 'null'::jsonb));
      end if;
    end if;
  end loop;
  if b = '{}'::jsonb and cardinality(ed) = 0 then return new; end if;

  select * into last from public.sheet_history h
    where h.sheet_id = new.id and h.at > now() - interval '10 minutes' and h.note is null
      and h.spent_budget is null and h.spent_leisure is null
    order by h.at desc limit 1;
  if found then
    b := b || last.before;
    a := last.after || a;
    select coalesce(jsonb_object_agg(key, b -> key), '{}') into b from jsonb_object_keys(b) key where (b -> key) is distinct from (a -> key);
    select coalesce(jsonb_object_agg(key, a -> key), '{}') into a from jsonb_object_keys(a) key where b ? key;
    ed := array(select distinct unnest(last.edited || ed));
    if b = '{}'::jsonb and cardinality(ed) = 0 then delete from public.sheet_history where id = last.id;
    else update public.sheet_history set before = b, after = a, edited = ed, at = now() where id = last.id; end if;
  else
    insert into public.sheet_history (sheet_id, owner_id, before, after, edited) values (new.id, new.owner_id, b, a, ed);
    delete from public.sheet_history where id in (
      select id from public.sheet_history where sheet_id = new.id and spent_budget is null and spent_leisure is null
      order by at desc offset 200);
  end if;
  return new;
end $function$;
