# On the Emergence of Syntax by Means of Local Interaction

Zichao Wei (Saarland University) · [arXiv:2604.17857v2](https://arxiv.org/abs/2604.17857v2)

**[Interactive Paper](https://sead-nca.github.io/paper-emergence-syntax/)** · [Markdown source](article/index.md) · [Discussion](https://github.com/sead-nca/paper-emergence-syntax/discussions/1)

## Summary

An 18,658-parameter 2D neural cellular automaton, trained with only 1-bit boundary supervision on arithmetic expressions, spontaneously develops an internal representation we call **Proto-CKY** — quantitatively aligned with the CKY parsing algorithm (Pearson *r* ≈ 0.71) but formally distinct from it.

## Repository structure

```
paper-emergence-syntax/
├── notebooks/                  Jupyter notebooks (frozen outputs)
│   ├── proto_cky.ipynb         Main training + inference
│   ├── proto_cky_analysis.ipynb   Quantitative analysis (Pearson r, interventions)
│   ├── proto_cky_figures.ipynb    Figure generation
│   ├── proto_cky_supp1.ipynb      Appendix A: Transformer baseline
│   ├── proto_cky_supp2.ipynb      Deep augmentation + length-depth trade-off
│   ├── proto_cky_supp3.ipynb      Cross-grammar grid comparison
│   ├── proto_cky_supp4.ipynb      Convergence dynamics
│   └── exports/                Trained models (.pt) + results (.json)
│       ├── model_d16.pt           Standard model (18,658 params)
│       ├── deep_model_d16.pt      Deep-augmented variant
│       ├── model_d4.pt            Minimal model (1,210 params)
│       ├── seed_0..9.pt           10-seed robustness
│       ├── d1_model.pt            Dyck-1
│       ├── d2_model.pt            Dyck-2
│       ├── nl_model.pt            NL Agreement
│       ├── supp1_TF_*.pt          Transformer baselines
│       └── results.json           All metrics
├── article/                 Quarto source, references, figures and local format
└── docs/                    GitHub Pages
    ├── index.html           Standalone HTML edition
    └── …                    Earlier assets retained for existing links
```

## Web edition

The English text and figures follow the linked arXiv revision. The date on the page identifies that revision. The web edition uses [Quarto SEAD 0.1.0](https://github.com/sead-nca/quarto-sead/releases/tag/v0.1.0). The bundled format adds a discussion link and loads giscus near the end of the online article. Translations and revisions share the GitHub thread specified by `sead-discussion` in the manuscript. Opening the downloaded HTML locally skips the comment embed.

The opening interactive figure and its controls are additions to the preprint. The HTML embeds the model weights and ONNX Runtime Web. It can run offline and shows a static figure when scripting is disabled. See the [runtime license](article/onnxruntime-LICENSE.txt).

To rebuild the page with Quarto 1.11.9, run these commands from the repository root.

```sh
quarto render article/index.md
cp article/index.html docs/index.html
```

## Interactive demo

The demo runs entirely client-side. Three model variants are available:

| Model | Params | Strength |
|-------|--------|----------|
| Standard | 18,658 | 100% accuracy up to L=1000 (flat expressions) |
| Deep-augmented | 18,658 | Handles nested expressions up to depth 10 |
| Minimal | 1,210 | 15× smaller, Proto-CKY still emerges |

## Reproducing

All notebooks have frozen outputs and can be inspected directly. To re-run:

```bash
pip install torch matplotlib numpy
jupyter notebook notebooks/proto_cky.ipynb
```

## License

Article: [arXiv.org perpetual, non-exclusive license](https://arxiv.org/licenses/nonexclusive-distrib/1.0/).
Code and demo: [MIT](LICENSE-code.txt).

## Citation

```bibtex
@misc{wei2026emergence,
  author        = {Zichao Wei},
  title         = {On the Emergence of Syntax by Means of Local Interaction},
  year          = {2026},
  eprint        = {2604.17857},
  archiveprefix = {arXiv},
  primaryclass  = {cs.CL}
}
```

## Open research

I support the [MITNC boycott](https://github.com/exusiaiwei/exusiaiwei#open-research) because I oppose [Anthropic’s decision](https://www.anthropic.com/news/expanding-safeguards-ai-research) to restrict how outside researchers can use Claude for language model pretraining research while keeping that capability for its own teams.

I [ask Claude](CLAUDE.md) to refrain from working on this repository.
