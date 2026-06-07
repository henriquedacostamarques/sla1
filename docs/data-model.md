# Modelagem de dados

## 1. Estratégia de tenancy

Usar apenas `user_id` é insuficiente para família e SaaS. O modelo adota:

- **`auth_user_id`**: identidade que autentica e opera o sistema;
- **`tenant_id`**: fronteira de faturamento, política, chaves e isolamento;
- **`subject_id`**: pessoa a quem os dados de saúde pertencem;
- **membership/subject_access**: papel e escopo de acesso.

Toda tabela de negócio carrega `tenant_id`; toda tabela clínica carrega também `subject_id`. Chaves estrangeiras compostas garantem que um `subject_id` pertença ao mesmo tenant. RLS verifica membership ativa e acesso ao sujeito. Workers usam identidade de serviço de escopo estreito e sempre recebem tenant/subject explicitamente.

## 2. Domínios

### Identidade, família e consentimento

- `tenants`: conta pessoal, família ou organização.
- `tenant_members`: usuários e papéis (`owner`, `admin`, `clinician`, `caregiver`, `member`, `viewer`).
- `subjects`: titulares clínicos, inclusive dependentes sem login.
- `subject_access`: quais membros podem ver/editar cada titular.
- `consents`: finalidade, versão do termo, base legal, status e timestamps.

### Ingestão e proveniência

- `ingestion_jobs`: máquina de estados de cada texto/arquivo.
- `source_assets`: hash, MIME detectado, bucket, retenção, scanner e estado; sem URL pública.
- `extraction_runs`: modelo/parser, versão, confiança, payload bruto restrito e erro.
- `audit_events`: ator, ação, recurso, decisão, IP truncado/hash, trace e metadados redigidos.

### Protocolos e pipeline

- `protocols`: identidade lógica e categoria.
- `protocol_versions`: JSON canônico imutável, schema, status, hash, revisão e vigência.
- `pipeline_definitions`: pipeline por tenant/subject, com histórico.
- `pipeline_slots`: posição, tipo esperado e versão de protocolo ativa.
- `rule_catalog`: DSL permitida, parâmetros, severidade e implementação do avaliador.

### Telemetria clínica

- `observation_definitions`: catálogo de biomarcadores/métricas com LOINC opcional, unidade UCUM, tipo e limites de plausibilidade.
- `observation_panels`: exame/registro agrupador, data, laboratório/dispositivo e origem.
- `observations`: valores atômicos; numérico, texto ou codificado; unidade, referência, confiança e proveniência.
- `symptom_definitions` e `symptom_logs`: sintomas parametrizados e intensidade.
- `adherence_logs`: execução de hábitos/ações com janela temporal.

O catálogo deve incluir os marcadores solicitados — hemograma, glicemia/glicose, HbA1c, insulina, lipidograma, triglicerídeos, tireoide, cortisol, ferritina, vitaminas, hormônios, TGO/TGP, creatinina, CPK e homocisteína — por seed/migration de dados clínicos revisada, não como colunas fixas. Novos biomarcadores entram sem alterar schema.

### Medicamentos e medicina natural

- `ingredients`: substâncias normalizadas (medicamento, planta, nutriente).
- `products`: apresentações comerciais e padronizadas.
- `product_ingredients`: composição, concentração e unidade.
- `subject_medications`: uso declarado, princípio ativo normalizado, dose, via e vigência.
- `interactions`: pares de ingredientes/classes, severidade, mecanismo, ação e evidência.
- `contraindications`: ingrediente versus condição, biomarcador, faixa ou atributo.
- `evidence_sources`: referência, qualidade, jurisdição e data de revisão.

Camapu, Ginkgo Biloba, alecrim, pata-de-vaca e adaptógenos são registros de catálogo. Nenhum recebe recomendação automática por nome ou idade sem regra revisada, preparação padronizada, dose, evidência e verificação de interação.

### Planos e relatórios

- `consultation_runs`: execução, snapshot, versões dos modelos e resultado de segurança.
- `recommendation_items`: ação candidata, regra de origem, explicação, severidade e estado.
- `daily_scripts`: plano diário aprovado/renderizável.
- `evolution_reports`: janela, dados comparados, limitações e narrativa.
- `training_templates`/`training_sessions`: agenda e execução parametrizadas.

## 3. Padrão de observação

Inspirado em HL7 FHIR `Observation`, cada valor clinicamente independente é uma linha:

```json
{
  "code": "body_weight",
  "coding": { "system": "http://loinc.org", "code": "29463-7" },
  "effective_at": "2026-06-06T07:30:00Z",
  "value": 78.4,
  "unit": "kg",
  "source": "ai_vision_user_confirmed",
  "confidence": 0.98,
  "reference_range": null,
  "provenance": { "ingestion_job_id": "...", "device": "..." }
}
```

Não guardar “exames ativos” como um blob mutável. Uma view/função seleciona a observação vigente por definição, janela, status, qualidade e data. O snapshot da consulta congela os IDs efetivamente usados.

## 4. Unidades e faixas

- Persistir valor original e unidade original.
- Converter para unidade canônica via tabela versionada de conversões; não pedir ao LLM que converta.
- Preferir UCUM para unidades e LOINC para exames quando houver mapeamento validado.
- Guardar a faixa impressa pelo laboratório junto ao resultado; sexo, idade, método e laboratório podem alterá-la.
- Limites de plausibilidade são controles de qualidade, não faixas diagnósticas.
- Valores alterados nunca são sobrescritos: criar correção/versionamento e manter proveniência.

## 5. Concorrência, idempotência e histórico

- Toda mutação assíncrona usa `idempotency_key` única por tenant.
- Versões de protocolo são append-only após aprovação.
- `effective_at` representa o evento clínico; `recorded_at`, a gravação.
- Soft delete não basta para LGPD: políticas de retenção e jobs de eliminação devem apagar/anonimizar conforme finalidade e obrigação.
- Relatórios e scripts referenciam snapshots e versões, permitindo explicar exatamente como foram gerados.

## 6. DDL de referência

`db/schema.sql` implementa o núcleo, não a totalidade do produto. Antes de produção, adicionar migrations separadas, testes de RLS por papel, particionamento/índices orientados por carga e revisão formal de privacidade.

## 7. Referências

- HL7 FHIR R4 `Observation`: <https://hl7.org/fhir/r4/observation.html>.
- PostgreSQL Row Security: <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>.
- Supabase recomenda RLS em todas as tabelas de schemas expostos: <https://supabase.com/docs/guides/database/postgres/row-level-security>.
