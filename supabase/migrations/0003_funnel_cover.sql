-- Funil: etapas da capa de entrada.
alter table funnel_events drop constraint if exists funnel_events_event_check;
alter table funnel_events add constraint funnel_events_event_check
  check (event in ('cover','start','step_1','cart','step_2','step_3','submitted'));
