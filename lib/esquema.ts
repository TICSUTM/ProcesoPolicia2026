export const ESQUEMA = `
create table if not exists ajustes (clave text primary key, valor text not null);

create table if not exists usuarios (
  id serial primary key,
  usuario text not null unique,
  nombre text not null,
  clave text not null,
  rol text not null default 'estudiante' check (rol in ('admin','estudiante')),
  activo boolean not null default true,
  creado timestamptz not null default now(),
  ultimo_ingreso timestamptz
);
create table if not exists sesiones (
  token text primary key,
  usuario_id int not null references usuarios on delete cascade,
  expira timestamptz not null
);
create table if not exists ingresos_fallidos (origen text not null, momento timestamptz not null default now());
create index if not exists ingresos_fallidos_i on ingresos_fallidos (origen, momento);

create table if not exists cursos (
  id serial primary key,
  nombre text not null,
  descripcion text not null default '',
  creado timestamptz not null default now()
);
create table if not exists secciones (id serial primary key, nombre text not null unique);
create table if not exists tematicas (
  id serial primary key,
  nombre text not null
);
-- Antes cada temática pertenecía a un curso; ahora son bancos que sirven para todos.
-- La columna curso_id de las bases antiguas se conserva, pero ya no se usa.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'tematicas' and column_name = 'curso_id' and is_nullable = 'NO') then
    alter table tematicas drop constraint if exists tematicas_curso_id_fkey;
    alter table tematicas alter column curso_id drop not null;
    update tematicas t set nombre = t.nombre || ' (' || t.id || ')'
      where exists (select 1 from tematicas o where o.nombre = t.nombre and o.id < t.id);
  end if;
end $$;
alter table tematicas add column if not exists seccion_id int references secciones on delete set null;
-- El nombre se puede repetir en secciones distintas.
drop index if exists tematicas_nombre;
create unique index if not exists tematicas_seccion_nombre on tematicas ((coalesce(seccion_id, 0)), nombre);
create table if not exists preguntas (
  id serial primary key,
  tematica_id int not null references tematicas on delete cascade,
  nombre text not null default '',
  tipo text not null check (tipo in ('opcion','corta','numerica','emparejar')),
  enunciado text not null,
  datos jsonb not null,
  retro text not null default '',
  huella text not null,
  unique (tematica_id, huella)
);
create table if not exists archivos (
  id text primary key,
  mime text not null,
  datos bytea not null
);

create table if not exists simuladores (
  id serial primary key,
  curso_id int not null references cursos on delete cascade,
  nombre text not null,
  instrucciones text not null default '',
  seleccion text not null default 'azar' check (seleccion in ('azar','fija')),
  minutos int,
  max_intentos int,
  nota_max numeric not null default 10,
  penalizacion numeric not null default 0,
  mezclar_preguntas boolean not null default true,
  mezclar_opciones boolean not null default true,
  revision text not null default 'final' check (revision in ('inmediata','final','nunca')),
  abre timestamptz,
  cierra timestamptz,
  publicado boolean not null default false,
  creado timestamptz not null default now()
);
create table if not exists simulador_tematicas (
  simulador_id int not null references simuladores on delete cascade,
  tematica_id int not null references tematicas on delete cascade,
  cantidad int not null check (cantidad > 0),
  primary key (simulador_id, tematica_id)
);
create table if not exists simulador_preguntas (
  simulador_id int not null references simuladores on delete cascade,
  pregunta_id int not null references preguntas on delete cascade,
  orden int not null,
  primary key (simulador_id, pregunta_id)
);

create table if not exists acceso_cursos (
  usuario_id int not null references usuarios on delete cascade,
  curso_id int not null references cursos on delete cascade,
  primary key (usuario_id, curso_id)
);
create table if not exists acceso_simuladores (
  usuario_id int not null references usuarios on delete cascade,
  simulador_id int not null references simuladores on delete cascade,
  primary key (usuario_id, simulador_id)
);

create table if not exists intentos (
  id serial primary key,
  simulador_id int not null references simuladores on delete cascade,
  usuario_id int not null references usuarios on delete cascade,
  inicio timestamptz not null default now(),
  limite timestamptz,
  fin timestamptz,
  nota numeric,
  nota_max numeric not null,
  penalizacion numeric not null,
  revision text not null
);
create unique index if not exists intentos_abierto on intentos (simulador_id, usuario_id) where fin is null;
create index if not exists intentos_usuario on intentos (usuario_id, simulador_id);
create table if not exists intento_preguntas (
  intento_id int not null references intentos on delete cascade,
  orden int not null,
  pregunta_id int references preguntas on delete set null,
  tematica text not null,
  copia jsonb not null,
  respuesta jsonb,
  comprobada boolean not null default false,
  fraccion numeric,
  primary key (intento_id, orden)
);
`
