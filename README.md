# SAP3Dinteractive

Interactive 3D explainers of SAP architectures, generated from an input architecture
(spec, Mermaid, PDF, PPTX or DOCX) and shown as a customer journey: how data and
information flow between SAP components, and what happens inside each one.

First journey: **AI-agent flow through Joule, SAP BTP and S/4HANA**.

Outputs: an interactive page, LinkedIn clips (1:1, 4:5, 16:9), carousel stills and a
technical write-up.

Status: Phase C (3D generator working on the first spec). See `docs/PLAN.md` and `docs/STORYBOARD.md`.

## Try it
```bash
pip install pyyaml
python3 skills/inkworks/kit/tools/spec_to_json.py specs/hybrid-watsonx-bdc.yaml   # spec -> JSON
python3 skills/inkworks/kit/serve.py 9081
# open http://localhost:9081/?m=journey&spec=hybrid-watsonx-bdc          (sheet layout)
#      http://localhost:9081/?m=journey&spec=hybrid-watsonx-bdc&layout=figure   (social layout)
```
A new architecture is a new YAML file in `specs/` (components, flows, stages). Items marked
`assumption` or `open` are drawn dashed and tagged "to be validated".

Built on [Inkworks](https://github.com/Moh4696/inkworks-skill) (MIT). See `NOTICE.md`.
