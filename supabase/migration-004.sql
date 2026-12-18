-- Porta 85 · migration 004: discounts only for students (proof of enrolment before the contract)
alter table discount_rules add column if not exists students_only boolean not null default false;

-- Academic year summer discount: students only, 40% in July and August (editable in Regras de preço)
update discount_rules set students_only = true, percent = 40
where stay_type in ('ano-letivo', 'academic_year') and months && array[7,8];

insert into discount_rules (name, stay_type, months, percent, students_only)
select 'Ano letivo – verão (estudantes)', 'ano-letivo', array[7,8], 40, true
where not exists (select 1 from discount_rules where stay_type in ('ano-letivo', 'academic_year') and months && array[7,8]);
