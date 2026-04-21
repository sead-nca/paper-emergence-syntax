# On the Emergence of Syntax by Means of Local Interaction

Companion repository for the paper by Zichao Wei (Saarland University).

**[Interactive Paper](https://sead-nca.github.io/paper-emergence-syntax/)** — Distill-style article with a browser-runnable demo (ONNX Runtime, ~78 KB model).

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
└── docs/                       GitHub Pages site
    ├── index.html              Interactive paper (Distill-style)
    ├── demo.js                 Browser demo (ONNX + Canvas)
    ├── demo.css
    ├── arithmetic.onnx         Standard model (78 KB)
    ├── arithmetic_deep.onnx    Deep-augmented model
    ├── arithmetic_d4.onnx      Minimal model (10 KB)
    ├── figures/                Paper figures
    └── shared/                 CSS + JS framework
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
Code and demo: [MIT](https://opensource.org/licenses/MIT).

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
