# Arquitetura técnica do MVP

## 1. Objetivos e princípios

### Objetivos do MVP

- Consolidar exames, bioimpedância, sono, sintomas, medicações e aderência em uma linha temporal por pessoa.
- Permitir entrada manual e importação por PDF/imagem com a mesma representação canônica.
- Executar uma esteira consultiva configurável de três camadas, sem lógica clínica hardcoded.
- Gerar Script do Dia, metas de hidratação, ajustes conservadores de treino e relatórios evolutivos explicáveis.
- Bloquear recomendações incompatíveis com medicamentos, contraindicações ou baixa qualidade de dados.
- Nascer multitenant e auditável para evoluir de uso pessoal para família e SaaS.

### Princípios não negociáveis

1. **Configuração é dado versionado.** Regras, unidades, limites, agendas, ingredientes e protocolos vivem em catálogos com vigência e versão.
2. **Modelo não é autoridade.** IA extrai e propõe; validadores determinísticos autorizam persistência e apresentação.
3. **Conteúdo externo é sempre não confiável.** PDF, imagem, OCR, texto e saída de modelo permanecem em uma zona de quarentena até validação.
4. **Separação entre identidade, tenant e paciente.** `user_id` autentica; `tenant_id` delimita o espaço SaaS; `subject_id` identifica a pessoa acompanhada.
5. **Fail closed para segurança clínica.** Incerteza em interação, dose, unidade ou identidade do medicamento impede recomendação acionável.
6. **Degradação graciosa não inventa dado clínico.** Na ausência de sono ou peso, o sistema reduz especificidade e exigência; não cria uma medição fictícia.

## 2. Stack recomendada

| Camada | Escolha para o MVP | Motivo e caminho de escala |
|---|---|---|
| Cliente | Flutter (Dart), Riverpod/BLoC, go_router | Um código para iOS, Android e web; módulos por feature e contratos tipados. |
| API/BFF | NestJS + TypeScript, REST/OpenAPI | Fronteira confiável, validação forte, DI, jobs e separação clara do cliente. GraphQL pode ser adicionado só quando necessário. |
| Banco | PostgreSQL gerenciado via Supabase | Relacional, JSONB controlado, RLS, extensões e portabilidade para RDS/Cloud SQL. |
| Auth | Supabase Auth no MVP | MFA, JWT e integração direta com RLS. IdP empresarial pode ser federado depois. |
| Arquivos | Buckets privados do Supabase Storage | URLs assinadas curtas, políticas por tenant e quarentena separada de arquivos aprovados. |
| Fila | Supabase Queues/pgmq no MVP; SQS/Pub/Sub em escala | Processamento assíncrono, retries, DLQ e idempotência. |
| Workers | Containers TypeScript/Python sem acesso público | OCR, CDR, antivirus, Vision, validação e relatórios em sandbox. |
| IA | Adapter de provedores + Model Gateway | Troca de modelo/provedor, políticas de retenção, quotas, redaction e avaliação centralizadas. |
| Regras | JSON Logic/CEL ou motor próprio restrito | Expressões declarativas, versionadas, sem `eval`, SQL ou código arbitrário. |
| Observabilidade | OpenTelemetry + Sentry + logs estruturados | Correlação por `trace_id`; PHI/PII redigida; métricas por estágio. |
| Infra | Terraform + GitHub Actions + ambientes isolados | Infra reproduzível, revisão de migrations e promoção dev/staging/prod. |

### Por que não Flutter → banco/IA diretamente

A leitura simples de dados não sensíveis pode usar o SDK Supabase sob RLS, mas mutações clínicas, upload, geração de recomendações e acesso a segredos passam pelo BFF. Isso reduz a superfície exposta, centraliza autorização, rate limiting, idempotência, auditoria e políticas de IA.

## 3. Diagrama lógico

```mermaid
flowchart LR
  APP[Flutter App] -->|OIDC/JWT + TLS| WAF[WAF / API Gateway]
  WAF --> BFF[NestJS BFF]
  BFF --> AUTH[Supabase Auth]
  BFF --> DB[(PostgreSQL + RLS)]
  BFF --> Q[(Queue)]
  BFF --> QSTORE[(Quarantine Storage)]
  Q --> SCAN[Scanner/CDR Sandbox]
  SCAN --> EXTRACT[OCR / PDF Parser / Vision]
  EXTRACT --> VALIDATOR[AI Validator]
  VALIDATOR --> POLICY[Schema + Policy Validator]
  POLICY --> DB
  POLICY --> CLEAN[(Approved Storage)]
  BFF --> ORCH[Consultant Orchestrator]
  ORCH --> SNAP[Context Snapshot Builder]
  SNAP --> DB
  ORCH --> PIPE[3-layer Pipeline]
  PIPE --> SAFETY[Interaction & Safety Engine]
  SAFETY --> LLM[LLM Consultant]
  LLM --> OUT[Output Schema + Safety Gate]
  OUT --> DB
  BFF --> APP
```

## 4. Modularidade do pipeline consultivo

### Modelo de composição

Uma `pipeline_definition` possui N slots ordenados. Para o produto atual são três:

1. `core_nutrition`
2. `detox`
3. `biohack_natural_medicine`

Cada slot aponta para uma `protocol_version` aprovada. O número três é uma configuração inicial, não uma condição espalhada pelo código. O orquestrador percorre os slots habilitados por `position`, permitindo inserir, desativar, reordenar ou substituir módulos.

Cada versão de protocolo contém somente uma DSL declarativa validada:

- escopo, objetivos e alegações permitidas;
- inclusões, exclusões e substituições;
- pré-condições por atributos e dados observados;
- regras com prioridade, severidade e justificativa;
- evidências/referências e responsável pela revisão;
- contraindicações e condições de bloqueio;
- schema e versão do compilador usado.

Não é permitido armazenar prompt executável, SQL, URL de ferramenta, template com instruções de sistema ou código. A IA Consultora recebe o JSON compilado como **dados delimitados**, nunca como instrução de maior prioridade.

### Execução

1. `ContextSnapshotBuilder` cria um snapshot imutável com perfil, consentimentos, observações vigentes, qualidade/proveniência, medicações, sintomas e aderência.
2. O motor carrega a pipeline ativa e suas versões exatas.
3. Cada camada recebe `context + state` e retorna `constraints`, `preferences`, `candidate_actions`, `warnings` e `explanations`.
4. Um reducer determinístico combina resultados: bloqueio vence alerta; alerta vence preferência; regras de maior criticidade não podem ser relaxadas por camada posterior.
5. O Safety Engine remove candidatos com contraindicação, interação, alergia, dose inválida, evidência insuficiente ou dados obrigatórios ausentes.
6. A IA transforma apenas os candidatos autorizados em linguagem natural e sequência diária.
7. O Output Gate valida JSON, referências às regras, limites de dose e ausência de diagnóstico/prescrição antes da persistência.

## 5. Fluxo A — upload de nova dieta ou protocolo em PDF

### 5.1 Recepção

1. O app solicita uma sessão de upload com `purpose`, `subject_id` opcional, tamanho e hash local.
2. O BFF autoriza usuário, tenant, papel e quota; cria `ingestion_job` e uma URL assinada de curta duração para bucket privado de quarentena.
3. O cliente envia o PDF diretamente ao storage. O nome original fica somente como metadado sanitizado; a chave física é UUID.
4. O storage confirma o hash e publica `upload.received`. Nenhum conteúdo é ainda consultável pela IA principal.

### 5.2 Firewall de Triagem

O worker executa, em ordem e com timeout:

1. **Validação física:** allowlist (`application/pdf`), tamanho/páginas, magic bytes, rejeição de arquivo cifrado, recursão, anomalias e duplicidade.
2. **Antimalware/CDR:** ClamAV ou serviço privado equivalente; reconstrução do PDF; parser em container sem rede, filesystem somente leitura e limites de CPU/memória.
3. **Extração:** texto e estrutura; OCR apenas se necessário. URLs, anexos, JavaScript, formulários e objetos incorporados são removidos.
4. **Normalização:** Unicode NFKC, remoção de caracteres de controle, limite de comprimento e segmentação. Sanitização não substitui queries parametrizadas nem escaping contextual.
5. **Detecção de conteúdo adversarial:** regras para comandos, exfiltração, instruções ao modelo, texto invisível e padrões multimodais. O conteúdo continua marcado como `UNTRUSTED_DOCUMENT`.
6. **IA Validadora isolada:** modelo sem ferramentas, sem acesso ao banco e sem segredos classifica se o documento é um protocolo de saúde estruturável e extrai campos para `protocol.schema.json`.
7. **Validação determinística:** JSON Schema com `additionalProperties: false`, enums controlados, limites numéricos, IDs de catálogo, unidade UCUM, referências válidas e regras clínicas permitidas.
8. **Policy/clinical gate:** bloqueia alegações perigosas, doses fora do catálogo, substituição de tratamento, ausência de contraindicações obrigatórias e conflitos com a política da organização. Conteúdo incerto vai para revisão humana.
9. **Persistência:** apenas o JSON canônico, hash, proveniência, versão do modelo/schema e decisão são gravados como rascunho. O arquivo bruto obedece retenção curta configurável e é eliminado, salvo consentimento/obrigação explícita.
10. **Ativação:** exige aprovação e cria uma versão imutável. Trocar uma camada altera o ponteiro da pipeline em transação e mantém rollback.

### 5.3 Estados do job

`created → uploaded → scanning → extracting → validating → needs_review|rejected|approved → persisted → source_deleted`

Cada transição é idempotente, auditada e pode ir para DLQ após retries. A interface acompanha o status por polling ou evento, sem bloquear a tela.

## 6. Fluxo B — print de bioimpedância ou sono

1. O app cria upload com `purpose=body_composition` ou `sleep` e envia a imagem para quarentena.
2. O Firewall valida formato real, tamanho/dimensões, remove EXIF/GPS, reencoda a imagem e faz antimalware.
3. Vision recebe a imagem higienizada com instrução fixa de **extração**, não aconselhamento. Retorna somente `observation-import.schema.json`.
4. O backend valida campos, tipos, unidades, limites fisicamente plausíveis e consistência (por exemplo, duração e percentuais).
5. Cada valor recebe `source=ai_vision`, confiança, região de origem e `needs_confirmation` quando abaixo do limiar configurado.
6. O usuário vê uma tela de confirmação/editável. Alterações geram `source=ai_vision_user_confirmed` e preservam o valor extraído na trilha de auditoria.
7. Entrada manual usa o mesmo endpoint e contrato, com `source=manual`; portanto gráficos e pipeline não distinguem formatos internos.
8. A persistência gera observações atômicas, com horário efetivo, unidade canônica, dispositivo opcional e vínculo ao job de origem.

## 7. Contexto clínico e IA Consultora

### Snapshot diário

O orquestrador nunca monta contexto com queries livres do modelo. Uma função de aplicação autorizada produz um snapshot com:

- idade calculada na data do snapshot (data de nascimento não precisa ir ao modelo);
- preferências, alergias, restrições e consentimentos;
- últimos exames válidos e sua faixa de referência original;
- tendências calculadas por código, sem diagnosticar;
- sono e composição corporal recentes com qualidade e lacunas;
- sintomas ativos e severidade;
- medicações normalizadas e seus princípios ativos;
- aderência recente;
- pipeline e catálogos vigentes.

O snapshot contém minimização de dados, `tenant_id`/`subject_id` pseudonimizados e nenhum identificador direto desnecessário. Fica associado à execução para reprodutibilidade.

### Interações fitoterápicas

1. A biblioteca representa ingrediente ativo, preparação, dose/faixa, evidência, contraindicações e relações com medicamentos/condições.
2. Medicamentos declarados são normalizados para princípio ativo; correspondência ambígua exige confirmação.
3. Antes de chamar a IA, SQL/código determinístico cruza candidatos naturais com interações por ingrediente, classe, via, gravidade e vigência.
4. `contraindicated` bloqueia; `major` bloqueia e orienta contato profissional; `moderate` não recomenda automaticamente; `minor` pode exibir alerta conforme política.
5. A IA só verbaliza o resultado. Ela não pode rebaixar a severidade nem inventar segurança.
6. Toda sugestão mostra “por quê”, dados considerados, dados faltantes, versão da regra e ação segura. Nunca se afirma que Camapu ou Ginkgo são apropriados apenas por idade; idade é um fator de elegibilidade, não prova de benefício ou segurança.

## 8. Script do Dia e degradação graciosa

O Script do Dia é um plano versionado com blocos (`nutrition`, `hydration`, `training`, `recovery`, `sleep`, `alerts`) e status (`draft`, `safe`, `needs_review`, `blocked`).

Exemplos de política conservadora configurável:

- sono ausente: manter plano basal, não inferir recuperação e evitar aumento automático de carga;
- sono ruim confirmado + fadiga: sugerir recuperação e reduzir intensidade dentro de limites previamente aprovados;
- peso ausente: usar a última medição válida dentro da janela configurada; se expirada, não calcular meta personalizada e solicitar atualização;
- exame sem unidade ou referência: não interpretar; exibir pendência;
- medicação não normalizada: bloquear sugestões fitoterápicas potencialmente interativas.

### Hidratação

A fórmula é uma regra versionada, não código fixo:

```text
base_ml = peso_vigente_kg × taxa_ml_por_kg
meta_ml = clamp(base_ml + adicional_treino, mínimo, máximo)
```

A configuração inicial pode permitir 35–45 ml/kg, adicional de 500–1000 ml para força/HIIT e alvo de 70% até 16h. O valor efetivo deve considerar limites clínicos, condições renais/cardiovasculares, clima e orientação profissional; contraindicação bloqueia a automação. Cada cálculo registra entradas, versão da fórmula e justificativa.

## 9. Relatório evolutivo

Ao finalizar um novo painel laboratorial:

1. um job normaliza unidades e identifica observações comparáveis pelo código e método;
2. calcula delta absoluto/percentual e tendência apenas entre valores compatíveis;
3. compara com a faixa de referência fornecida pelo laboratório e faixa clínica governada, mantendo ambas distintas;
4. agrega aderência na janela precedente, mas rotula correlação como associação — não causalidade;
5. produz séries para o frontend e narrativa condicionada a evidências;
6. destaca dados ausentes, mudança de laboratório/método e outliers para confirmação.

## 10. Escopo funcional e roadmap

### MVP (12–16 semanas, equipe enxuta)

- Auth/MFA opcional, tenant pessoal e perfis familiares.
- Consentimentos, perfil, medicamentos e sintomas.
- Entrada manual e importação Vision de bioimpedância/sono.
- Exames manuais e importação estruturada inicial.
- Catálogos, pipeline de três slots e upload de protocolo com revisão.
- Script do Dia com hidratação, treino, recuperação e alertas.
- Dashboard e relatório comparativo básico.
- Auditoria, exportação e eliminação de conta.

### Fora do MVP

- Diagnóstico, prescrição, ajuste de medicamento ou emergência.
- Integração plena com laboratórios/wearables; começar por adaptadores após validar o modelo.
- Marketplace público de protocolos.
- Agente com navegação web ou execução autônoma.
- Recomendação automática em gravidez, doença renal/hepática, anticoagulação ou cenários de alto risco sem revisão profissional.

## 11. Referências normativas e técnicas

- OWASP recomenda defesa em profundidade para upload: allowlist, assinatura, tamanho, nome gerado, armazenamento segregado, antivirus/sandbox e CDR: <https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html>.
- OWASP LLM01:2025 reconhece injeção direta, indireta e multimodal e recomenda saída estruturada validada, menor privilégio e separação de conteúdo externo: <https://genai.owasp.org/llmrisk/llm01-prompt-injection/>.
- NIST AI RMF e o perfil de IA generativa orientam governança, medição e gestão contínua de risco: <https://www.nist.gov/itl/ai-risk-management-framework>.
- HL7 FHIR `Observation` orienta a representação interoperável de medições e resultados atômicos: <https://hl7.org/fhir/r4/observation.html>.
