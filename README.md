# Blueprint técnico — Plataforma de Saúde Integrativa

Este repositório contém a proposta de arquitetura para um MVP pessoal que possa evoluir, sem reescrita estrutural, para um SaaS multitenant de saúde integrativa, longevidade e acompanhamento de hábitos.

> **Limite clínico e regulatório:** o produto deve ser apresentado como apoio educacional e de autocuidado, não como diagnóstico, prescrição ou substituto de profissional habilitado. Recomendações envolvendo exames, medicamentos, suplementos e fitoterápicos precisam de regras clínicas revisadas, rastreabilidade, contraindicações e escalonamento para revisão humana. A adoção de controles técnicos não equivale, isoladamente, a conformidade com LGPD, HIPAA ou regulação de software como dispositivo médico.

## Artefatos

- [`docs/architecture.md`](docs/architecture.md): escopo do MVP, stack, componentes, pipeline de IA e fluxos ponta a ponta.
- [`docs/data-model.md`](docs/data-model.md): modelagem de dados, entidades, biomarcadores, protocolos e auditoria.
- [`docs/security.md`](docs/security.md): modelo de ameaças, Firewall de Triagem, isolamento multitenant e governança de IA.
- [`db/schema.sql`](db/schema.sql): DDL PostgreSQL inicial com RLS e tabelas centrais.
- [`schemas/protocol.schema.json`](schemas/protocol.schema.json): contrato rígido para protocolos validados.
- [`schemas/observation-import.schema.json`](schemas/observation-import.schema.json): contrato unificado para entrada manual e Vision.

## Decisões principais

1. **Flutter** no cliente móvel/web para acelerar o MVP cross-platform.
2. **Backend-for-Frontend em TypeScript/NestJS** como fronteira confiável; o aplicativo não chama modelos de IA nem tabelas clínicas sensíveis diretamente.
3. **Supabase gerenciado** no MVP para Auth, PostgreSQL, Storage e recursos operacionais, mantendo SQL portável para PostgreSQL.
4. **Fila assíncrona e workers isolados** para OCR/Vision, antivirus, validação de protocolos, relatórios e execução consultiva.
5. **Multitenancy por `tenant_id` e paciente por `subject_id`**, com RLS, em vez de depender apenas de `user_id`. Isso permite família, cuidadores e organizações sem misturar identidade de login com titular clínico.
6. **Protocolos versionados e data-driven**: as três camadas são slots ordenados que apontam para versões imutáveis de protocolos; nenhum alimento, planta, treino, faixa ou limiar clínico fica fixo no código.
7. **IA sem autoridade clínica ou transacional**: modelos produzem propostas estruturadas; código determinístico valida schema, unidade, proveniência, limites, interações e permissões antes de persistir ou exibir.

## Fases sugeridas

- **MVP pessoal:** autenticação, um tenant, múltiplos perfis, entrada manual, upload assíncrono, telemetria, pipeline de três camadas, Script do Dia e alertas conservadores.
- **Beta família:** convites, papéis, consentimento por perfil, exportação/eliminação, revisão humana e observabilidade clínica.
- **SaaS:** billing, quotas, SSO empresarial, residência de dados, ambientes regionais, trilhas regulatórias, interoperabilidade FHIR e biblioteca clínica governada.
