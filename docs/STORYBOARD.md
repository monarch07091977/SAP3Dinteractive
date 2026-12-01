# Storyboard v0.3: Hybrid agent journey (IBM Watson on-prem + SAP BDC on GCP + S/4HANA on-prem)

Status: DRAFT for your review (Phase B). Nothing is built in 3D yet.
Legend: **[SAP]** = supported by SAP/Google public documentation I found. **[ASSUMPTION]** = my
design inference, needs your confirmation. **[OPEN]** = I could not verify; needs your input.

## 1. Scenario
AI agents built on **IBM Watson**, deployed **on-premise**, need business context and data from
**SAP Business Data Cloud (BDC)** hosted on **GCP**, reached through **SAP Integration Suite**
also on GCP. The source system is **S/4HANA on-premise**. The agent should use the BDC
**knowledge graph and ontology**, and the result should be usable in S/4HANA on-premise.

## 2. Components (3D blocks) and zones
| Zone | Component | Role in the story |
|---|---|---|
| On-prem | IBM Watson agent(s) | Receives the request, reasons, decides which tool/agent to call [ASSUMPTION: the runtime can call REST/MCP/A2A endpoints] |
| On-prem | SAP S/4HANA | System of record; data source and target of business actions |
| On-prem | SAP Cloud Connector | Secure tunnel from on-prem to SAP BTP/Datasphere; needed for S/4HANA on-prem connections [SAP] |
| Link | Private connectivity (VPN / Interconnect) | Carries Watson's outbound calls to GCP [ASSUMPTION: Cloud Router/VPN as in SAP's EIC-on-GCP reference] |
| GCP | SAP Integration Suite (cloud, or Edge Integration Cell on GCP) | Governed entry point: API, A2A connectivity, MCP gateway [SAP] |
| GCP | SAP BDC: data products | Curated S/4HANA data products, replicated from source [SAP] |
| GCP | SAP BDC: Ontology Manager + Knowledge Graph | Concepts, relationships, constraints, mappings; materialised as RDF triples in HANA Cloud Knowledge Graph [SAP] |
| GCP | BDC Connect / Delta Sharing | Zero-copy sharing with BigQuery/Databricks (optional side branch) [SAP] |

BDC on GCP is available in several regions including Saudi Arabia [SAP/press, check current list].

## 3. Journey stages
Packet colours: request (blue), identity/token (amber), semantic/ontology (green), data (grey), action (red).

| # | Stage | What moves | What happens inside (cutaway) |
|---|---|---|---|
| 0 | **Foundation (pre-journey, runs in the background)** | S/4HANA CDS views -> Cloud Connector -> BDC/Datasphere replication flow -> data products | CDS views enabled for extraction; replication flow runs; data products published [SAP: replication flows from S/4HANA on-prem via Cloud Connector]. Ontology Manager maps ontology to data products; Spark pipeline materialises it into the HANA Cloud Knowledge Graph [SAP] |
| 1 | **Ask** | User request -> Watson agent | Intent captured on-prem; user identity attached |
| 2 | **Reason** | Inside Watson | Agent decides it needs business meaning (not just raw data) and picks the SAP tool |
| 3 | **Connect** | Watson -> private link -> Integration Suite (GCP) | **Direction matters:** Watson initiates outbound; nothing opens inbound to on-prem [ASSUMPTION]. Integration Suite applies auth, policy, routing; A2A/MCP gateway for agent traffic [SAP] |
| 4 | **Ground in meaning** | Integration Suite -> BDC Ontology Manager (MCP) | Agent retrieves concepts, relationships, constraints; can run SPARQL over the knowledge graph [SAP: Ontology Manager exposes an MCP server; Joule uses it with the end user's identity. OPEN: can a non-Joule client like Watson call it directly?] |
| 5 | **Fetch governed data** | Knowledge graph -> data products | Ontology-to-data mappings resolve the question to governed data products; row-level security from the user identity [OPEN: exact mechanism] |
| 6 | **Decide** | Back to Watson | Agent combines semantic context + data, forms a recommended action |
| 7 | **Act on S/4HANA** | Watson -> Integration Suite -> Cloud Connector -> S/4HANA on-prem | API/OData call with user context; S/4 authorisation checks; business action executes [ASSUMPTION: principal propagation setup] |
| 8 | **Embedded in the S/4HANA process** | Agent action -> S/4HANA process steps | Agent performs the step inside the running S/4 process, with the user's authorisations: **PR to PO** (create/convert to purchase order) and **invoice verification** (post/park supplier invoice). Cutaway shows the document flow: PR -> PO -> goods receipt -> invoice -> match -> post. Candidate APIs: OData `API_PURCHASEORDER_PROCESS_SRV` (V2) / `API_PURCHASEORDER` (V4) and `API_SUPPLIERINVOICE_PROCESS_SRV` [SAP KBAs; note these KBAs cover Cloud editions, **verify availability and release for your on-prem version**]. PR API name: [OPEN, verify] |
| 9 | **Answer** | Result -> Watson -> user | Natural-language answer with the business context used |

Optional side branch: BDC Connect shares data zero-copy with BigQuery for analytics, bidirectionally [SAP/Google].

## 4. Decisions (v0.2)

### 4.1 "Embedded" means: the agent executes S/4HANA processes (confirmed by you)
Stage 8 now shows PR-to-PO and invoice verification being performed by the agent. The ontology
supplies meaning (e.g. what a "valid vendor", "price variance" or "tolerance" means and how
entities relate); the S/4HANA API performs the posting. Design principle I recommend: **the
graph informs, a deterministic API acts**, with a human-approval gate for postings above a threshold [ASSUMPTION].

### 4.2 Protocol: options and recommendation
| Option | Where it fits | Pros | Cons |
|---|---|---|---|
| **A2A** (agent-to-agent) | Watson agent delegates a task to an SAP agent (Joule Agent via Agent Gateway / Integration Suite A2A) | SAP's preferred route for external agents; governed and secured by SAP; Watson (watsonx Orchestrate) can orchestrate external A2A agents | Needs an SAP-side agent to receive the task; both sides must match A2A version |
| **MCP** (tools) | Watson calls SAP capabilities as tools (Integration Suite MCP gateway, Ontology Manager MCP) | Simple tool discovery; Watson supports MCP tools; fits ontology lookups | SAP positions A2A, not direct MCP, for external interoperability; MCP is for tools, not for agent delegation |
| **OData/REST via API Management** | The final S/4HANA write (PO, invoice) | Deterministic, idempotent, auditable, easiest to secure and test | No semantic discovery; the agent needs its own mapping |

**Recommendation for the demo (my judgement):**
1. **A2A** as the main journey protocol between the Watson agent and SAP (it is what SAP recommends for third-party agents and is the clearest "agent talks to agent" story).
2. **MCP** for the grounding step (ontology and knowledge-graph lookups) shown as a tool call.
3. **OData over Integration Suite** for the actual PR-to-PO and invoice postings, because a financial posting should be a deterministic, auditable call, not a free-form agent action.
The 3D view will colour each hop by protocol so viewers see why each was chosen.
Assumption: Watson means **watsonx Orchestrate**. If it is another Watson product, the Watson-side details change.

### 4.3 Integration Suite on GCP: recommended option
**Recommendation: Edge Integration Cell (EIC) in your own private GCP project, with cloud design time.**
Why: (1) your agents and S/4HANA are on-prem, so the transactional PR/PO/invoice traffic should
stay inside your private network boundary rather than pass through a multi-tenant runtime;
(2) design time stays in SAP's cloud cockpit while runtime executes in your landscape;
(3) a Cloud Connector instance can be embedded or reused;
(4) SAP publishes a reference architecture for EIC on GCP (VPC, multi-AZ, Cloud Router / VPN / Interconnect to on-prem).
Use the **multi-tenant cloud Integration Suite** instead only if no data-residency or sovereignty
restrictions apply and traffic is cloud-to-cloud or cloud-to-on-prem.
Caveat [OPEN]: I did not verify that the A2A and MCP gateway features are available on EIC; this must be checked against current SAP documentation before the demo claims it.

## 5. Confirmed inputs (v0.3)
| Item | Your answer | Effect on the design |
|---|---|---|
| Agent platform | watsonx Orchestrate | Watson side registers SAP as an external A2A agent and imports MCP tools |
| Data residency | Required | Confirms **Edge Integration Cell** as the runtime. Also BDC must sit in an in-country GCP region [ASSUMPTION: verify the region list for your country] |
| Connectivity | Cloud VPN | Encrypted IPsec tunnel between on-prem and GCP VPC. Depict as encrypted link; Interconnect noted as an upgrade path for bandwidth/latency [ASSUMPTION] |
| S/4HANA release | 2025 (on-prem) | Use OData V2 PO and supplier-invoice APIs; confirm PR API and exact names in SAP Business Accelerator Hub for your release [OPEN, verify] |

## 5a. Still open (do not block the 3D build)
1. Can Watson reach the Ontology Manager MCP directly, or must it go through Joule / Agent Gateway? Until confirmed, the 3D shows it via Integration Suite and labels it "to be validated".
2. Are A2A and MCP gateway features available on EIC? Same treatment: shown, labelled "to be validated".
3. Which IdP issues the user identity?

## 6. Next step
1. **Stage 8:** what does "embedded in S/4HANA on-prem" mean in your design: semantics available to the agent at call time, ontology/metadata synced back, or something custom?
2. **Watson product:** watsonx Orchestrate, a custom agent, or Watson Assistant? Which protocols can it speak (REST, MCP, A2A)?
3. **Integration Suite on GCP:** the multi-tenant cloud service in a GCP region, or **Edge Integration Cell** running in your own GCP project?
4. **Connectivity:** Cloud VPN or Dedicated Interconnect between on-prem and GCP? Any requirement that data never leaves the country?
5. **Direct ontology access:** is it acceptable for Watson to reach the Ontology Manager MCP through Integration Suite, or must SAP's Joule be the front door (SAP's stated preference for external agents is A2A via Agent Gateway)?
6. **Identity:** which IdP issues the user identity (corporate IdP, SAP IAS)?

After you answer or edit this file, I will fix it as the first sample architecture spec (YAML)
and start the 3D generator against it.

## Sources
- SAP Architecture Center, Ontology Manager in BDC (MCP server, SPARQL, OWL/RDF/SHACL, HANA Cloud Knowledge Graph): https://architecture.learning.sap.com/docs/ref-arch/e15602
- SAP, AI with BDC / knowledge graph: https://www.sap.com/mena/products/data-cloud/artificial-intelligence.html
- Google Cloud, replicating S/4HANA to BigQuery via Datasphere replication flows, Cloud Connector: https://docs.cloud.google.com/sap/docs/sap-datasphere-cds-replication-bigquery
- SAP Architecture Center, Edge Integration Cell on GCP: https://architecture.learning.sap.com/docs/ref-arch/04c9a0
- SAP Architecture Center, A2A and MCP interoperability (Agent Gateway, Integration Suite A2A, IBM Cloud agents): https://architecture.learning.sap.com/docs/ref-arch/76ec36
- SAP Architecture Center, Integration Suite A2A connectivity: https://architecture.learning.sap.com/docs/ref-arch/fe0d1d
- SAP News, BDC Connect / Google Cloud: https://news.sap.com/2025/10/sap-google-cloud-redefine-enterprise-ai-zero-copy-data-google-bigquery/
- IT Brief, BDC regions on Google Cloud: https://itbrief.com.au/story/sap-google-cloud-expand-zero-copy-data-access-for-bigquery
- IBM, watsonx Orchestrate with A2A and MCP: https://developer.ibm.com/articles/watsonx-orchestrate-agentic-control-plane/
- IBM, watsonx Orchestrate on-prem and open standards: https://ibm.com/products/watson-assistant
- SAP Architecture Center, A2A preferred for external interoperability: https://architecture.learning.sap.com/docs/golden-path/ai-golden-path/build-and-deliver/build-ai-agents
- SAP Learning, Edge Integration Cell design vs runtime: https://learning.sap.com/courses/introducing-edge-integration-cell/differentiating-design-time-and-runtime-options_d858c9b8-ac5f-471a-98b7-765221f65bc8
- SAP Architecture Center, EIC and data residency: https://architecture.learning.sap.com/docs/ref-arch/263f576c90
- SAP KBA 3360429 (purchase order APIs): https://userapps.support.sap.com/sap/support/knowledge/en/3360429
- SAP KBA 3439469 (supplier invoice API): https://userapps.support.sap.com/sap/support/knowledge/en/3439469
