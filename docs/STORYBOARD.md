# Storyboard v0.1: Hybrid agent journey (IBM Watson on-prem + SAP BDC on GCP + S/4HANA on-prem)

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
| 8 | **Embed / feed back** | Ontology semantics -> S/4HANA | **[OPEN]** "Embedded in S/4HANA on-prem": I found no public doc showing the BDC knowledge graph embedded inside on-prem S/4HANA. Options to depict: (a) semantics served on demand via the agent/API layer; (b) data and metadata sent back as data products; (c) a custom extension. Needs your decision |
| 9 | **Answer** | Result -> Watson -> user | Natural-language answer with the business context used |

Optional side branch: BDC Connect shares data zero-copy with BigQuery for analytics, bidirectionally [SAP/Google].

## 4. Open questions for you (these decide the story)
1. **Stage 8:** what does "embedded in S/4HANA on-prem" mean in your design: semantics available to the agent at call time, ontology/metadata synced back, or something custom?
2. **Watson product:** watsonx Orchestrate, a custom agent, or Watson Assistant? Which protocols can it speak (REST, MCP, A2A)?
3. **Integration Suite on GCP:** the multi-tenant cloud service in a GCP region, or **Edge Integration Cell** running in your own GCP project?
4. **Connectivity:** Cloud VPN or Dedicated Interconnect between on-prem and GCP? Any requirement that data never leaves the country?
5. **Direct ontology access:** is it acceptable for Watson to reach the Ontology Manager MCP through Integration Suite, or must SAP's Joule be the front door (SAP's stated preference for external agents is A2A via Agent Gateway)?
6. **Identity:** which IdP issues the user identity (corporate IdP, SAP IAS)?

## 5. Next step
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
