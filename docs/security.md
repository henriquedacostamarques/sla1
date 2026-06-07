# Segurança, privacidade e governança de IA

## 1. Classificação e postura

Dados de saúde, biometria, sintomas, medicamentos, imagens e inferências são dados pessoais sensíveis. O MVP deve adotar privacy/security by design, minimização, finalidade explícita e acesso mínimo. A LGPD classifica dados de saúde, genéticos e biométricos vinculados a uma pessoa como sensíveis; a base legal e os papéis de controlador/operador precisam de avaliação jurídica por finalidade e jurisdição.

O produto não deve anunciar “conformidade” por usar Supabase ou criptografia. Conformidade envolve contratos, processos, pessoas, resposta a incidentes, direitos do titular, retenção, avaliação de impacto e configuração operacional.

## 2. Trust boundaries

1. **Dispositivo do usuário:** não confiável; apenas credenciais de cliente e cache criptografado mínimo.
2. **Edge/WAF:** TLS, bot/abuse control, rate limit, limite de payload e validação inicial.
3. **BFF:** autenticação, autorização, schema, idempotência e auditoria.
4. **Quarentena:** objetos privados sem renderização pública e sem consumo pelo Consultor.
5. **Sandbox de parsing:** sem rede/segredos, usuário não root, filesystem efêmero read-only, seccomp e quotas.
6. **Zona clínica:** PostgreSQL/RLS e storage aprovado; acesso por finalidade.
7. **Model Gateway:** pseudonimização, DLP, contrato com provedor, retenção desativada quando disponível e logging sem conteúdo sensível.

## 3. Firewall de Triagem

Sanitização de strings e uma IA Validadora, sozinhas, não neutralizam prompt/SQL injection. O controle é composto:

- allowlist de extensão e MIME detectado por magic bytes;
- limites de bytes, páginas, pixels, tempo e frequência;
- arquivo renomeado por UUID e hash SHA-256;
- bucket privado separado e URLs assinadas curtas;
- antivirus, CDR, reencode de imagens e remoção de metadados;
- parser atualizado em sandbox sem egress;
- texto externo delimitado e rotulado como não confiável;
- modelo validador sem ferramentas, banco, memória global ou acesso entre tenants;
- saída via Structured Outputs/JSON Schema rígido;
- validação determinística e allowlist de IDs/operadores;
- queries parametrizadas; nenhuma concatenação de SQL;
- encoding contextual na UI e CSP para conteúdo renderizado;
- revisão humana para risco/baixa confiança;
- retenção curta e eliminação verificável do bruto.

A saída da IA também é não confiável. Ela pode conter campos inválidos, alegações perigosas ou instruções; por isso passa pelo mesmo princípio de validação antes de uso.

## 4. Isolamento multitenant

### Banco

- `tenant_id NOT NULL` em toda entidade de domínio e `subject_id` em dado clínico.
- RLS habilitada e forçada (`FORCE ROW LEVEL SECURITY`) nas tabelas sensíveis.
- Políticas `USING` e `WITH CHECK`; FK composta impede vínculo cross-tenant.
- Índices iniciando por `tenant_id` para desempenho das policies.
- Role do app sem `BYPASSRLS`; owner da tabela não é usado pelo runtime.
- Service role nunca vai para o cliente. Workers recebem credenciais separadas e escopo por job.
- Views expostas usam `security_invoker`; funções `SECURITY DEFINER` têm `search_path` fixo, grants mínimos e revisão.

### Storage e fila

- Chave: `quarantine/{tenant_id}/{subject_id|none}/{job_id}/{asset_id}`.
- Policies conferem membership; não confiam no path fornecido pelo cliente.
- Mensagens contêm IDs, não PHI. Worker busca dados após autorização de serviço.
- Dead-letter queues mantêm metadados mínimos e seguem retenção.

### Testes obrigatórios

- usuário A não lê/escreve tenant B mesmo alterando UUID;
- membro sem acesso ao `subject_id` dependente recebe negação;
- insert com `tenant_id` forjado falha em `WITH CHECK`;
- função, view, realtime, storage e exportação respeitam a mesma fronteira;
- job atrasado/repetido não opera após revogação de acesso.

## 5. IAM e criptografia

- MFA obrigatório para equipe/admin e recomendado ao usuário.
- RBAC + ABAC por tenant, subject, finalidade e papel.
- Sessões curtas, refresh rotation, revogação e detecção de sessão anômala.
- TLS 1.2+ em trânsito; criptografia gerenciada em repouso; KMS para segredos e chaves de aplicação.
- Para escala regulada, envelope encryption por tenant/campo para identificadores de alta sensibilidade e rotação versionada.
- Segredos somente em secret manager; nunca em app, logs, prompts ou banco em texto.
- Backups criptografados, restore testado, RPO/RTO definidos e eliminação propagada conforme capacidade/obrigação.

## 6. Segurança clínica

### Hierarquia de decisão

1. emergência/red flags → interromper fluxo e orientar atendimento apropriado;
2. contraindicação/interação crítica → bloqueio;
3. dado ausente/ambíguo → pedir confirmação ou degradar;
4. regra clínica revisada → candidatos permitidos;
5. IA → explicação e personalização textual, sem ampliar permissões.

### Guardrails

- Não diagnosticar, prescrever, suspender ou alterar medicamento.
- Não inferir deficiência apenas por sintomas; exigir resultado, unidade, faixa e vigência adequados.
- Não gerar dose fora de catálogo revisado.
- Não recomendar planta se medicamento estiver sem normalização ou interação não tiver sido avaliada.
- Red flags, gravidez, lactação, menores, doença renal/hepática e polifarmácia entram em políticas conservadoras configuráveis.
- Toda recomendação apresenta evidência, confiança, limitações, dados usados e opção de feedback.
- Botão de reportar dano/erro e processo de revisão/recall de protocolos.

## 7. Governança do modelo

- Registro de modelo: provedor, versão, região, finalidade, data, parâmetros e política de retenção.
- Prompt e schema versionados; execução referencia suas versões.
- Conjunto de avaliação com casos normais, missing data, unidades adversas, interação, injection multilíngue e imagem maliciosa.
- Métricas: precisão de extração por campo, taxa de confirmação, falso negativo de interação, rejeição, abstention, drift e incidentes.
- Canary e rollback para prompts/modelos; nenhuma troca silenciosa em produção.
- Red teaming periódico, incluindo prompt injection indireta/multimodal e exfiltração cross-tenant.
- Human-in-the-loop para publicação de protocolo e mudanças de regra de alto risco.

## 8. Logging e auditoria

Registrar evento, não conteúdo clínico bruto:

- quem/quando/tenant/subject/recurso/ação/resultado/justificativa;
- IDs de snapshot, protocolo, regra, modelo e trace;
- acesso, exportação, consentimento, alteração, bloqueio e eliminação;
- logs imutáveis e com acesso segregado; hash/encadeamento opcional para evidência;
- redaction de tokens, prompts, imagens, nomes, datas de nascimento e valores sensíveis;
- alertas para enumeração, download em massa, falhas RLS, uploads anômalos e custos de IA.

## 9. LGPD/HIPAA e ciclo de vida

Checklist mínimo para validação jurídica e de privacidade:

- inventário e mapa de fluxo de dados;
- finalidade/base legal por operação, consentimento quando aplicável e revogação;
- RIPD/DPIA antes de escala;
- política de retenção por classe e eliminação verificável;
- acesso, correção, portabilidade, oposição e eliminação do titular;
- DPA/BAA e localização/subprocessadores dos fornecedores conforme jurisdição;
- plano de incidentes, comunicação e exercícios;
- segregação de ambientes e proibição de dados reais em desenvolvimento;
- avaliação se funcionalidades futuras caracterizam dispositivo médico/software regulado.

## 10. Referências

- LGPD, Lei nº 13.709/2018: <https://www.planalto.gov.br/ccivil_03/_Ato2015-2018/2018/Lei/L13709compilado.htm>.
- HHS, HIPAA Security Rule: <https://www.hhs.gov/hipaa/for-professionals/security/laws-regulations/index.html>.
- OWASP File Upload Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html>.
- OWASP LLM01:2025 Prompt Injection: <https://genai.owasp.org/llmrisk/llm01-prompt-injection/>.
- NIST AI RMF: <https://www.nist.gov/itl/ai-risk-management-framework>.
- PostgreSQL Row Security: <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>.
- Supabase Security/RLS: <https://supabase.com/docs/guides/security> e <https://supabase.com/docs/guides/database/postgres/row-level-security>.
