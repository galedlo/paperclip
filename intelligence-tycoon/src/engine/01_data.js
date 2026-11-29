/* Intelligence Tycoon — data-driven content. All brands and products are fictional. */
var D = IT.D = {};

// ---------------- GPUs / accelerators ----------------
// fp32, fp16 (tensor, dense TFLOPS), fp8, vram GB, bw GB/s, watts, price €, link, rel (annual failure prob)
function G(id, name, brand, cls, year, fp32, fp16, fp8, vram, bw, w, price, link, extra) {
  var g = { id: id, name: name, brand: brand, cls: cls, year: year, fp32: fp32, fp16: fp16, fp8: fp8 || 0, vram: vram, bw: bw, w: w, price: price, link: link, rel: cls === 'consumer' ? 0.05 : 0.025, bf16: year >= 2020, fp4: 0 };
  if (extra) for (var k in extra) g[k] = extra[k];
  return g;
}
D.gpus = [
  G('gx560', 'Verdant GX 560', 'Verdant', 'consumer', 2011, 1.26, 1.26, 0, 1, 128, 150, 180, 'pcie'),
  G('gx680', 'Verdant GX 680', 'Verdant', 'consumer', 2012, 3.1, 3.1, 0, 2, 192, 195, 450, 'pcie'),
  G('r7970', 'Crimson R7970', 'Crimson', 'consumer', 2012, 3.8, 3.8, 0, 3, 264, 250, 420, 'pcie'),
  G('dck20', 'Verdant DC-K20', 'Verdant', 'datacenter', 2012, 3.5, 3.5, 0, 5, 208, 225, 3200, 'pcie'),
  G('gxapex', 'Verdant GX Apex', 'Verdant', 'workstation', 2013, 4.5, 4.5, 0, 6, 288, 250, 950, 'pcie'),
  G('dck40', 'Verdant DC-K40', 'Verdant', 'datacenter', 2013, 4.3, 4.3, 0, 12, 288, 235, 4500, 'pcie'),
  G('gx980', 'Verdant GX 980', 'Verdant', 'consumer', 2014, 4.6, 4.6, 0, 4, 224, 165, 550, 'pcie'),
  G('r390', 'Crimson R9 390X', 'Crimson', 'consumer', 2015, 5.9, 5.9, 0, 8, 384, 275, 430, 'pcie'),
  G('gxapexx', 'Verdant GX Apex X', 'Verdant', 'workstation', 2015, 6.6, 6.6, 0, 12, 336, 250, 1000, 'pcie'),
  G('gx1080', 'Verdant GX 1080', 'Verdant', 'consumer', 2016, 8.9, 8.9, 0, 8, 320, 180, 650, 'pcie'),
  G('dcp100', 'Verdant DC-P100', 'Verdant', 'datacenter', 2016, 9.3, 18.7, 0, 16, 732, 300, 7000, 'xlink1'),
  G('gx1080t', 'Verdant GX 1080 Ti', 'Verdant', 'consumer', 2017, 11.3, 11.3, 0, 11, 484, 250, 750, 'pcie'),
  G('dcv100', 'Verdant DC-V100', 'Verdant', 'datacenter', 2017, 15.7, 125, 0, 32, 900, 300, 9000, 'xlink2'),
  G('mi50', 'Crimson MI-50', 'Crimson', 'datacenter', 2018, 13.4, 26.8, 0, 32, 1024, 300, 5000, 'pcie'),
  G('gx2080t', 'Verdant GX 2080 Ti', 'Verdant', 'consumer', 2018, 13.4, 54, 0, 11, 616, 250, 1150, 'pcie'),
  G('tpu3', 'Tensora T3 Pod-card', 'Tensora', 'accel', 2018, 0, 123, 0, 32, 900, 280, 8000, 'xlink2', { dcOnly: true }),
  G('gx3090', 'Verdant GX 3090', 'Verdant', 'consumer', 2020, 35.6, 71, 0, 24, 936, 350, 1500, 'pcie'),
  G('dca100', 'Verdant DC-A100', 'Verdant', 'datacenter', 2020, 19.5, 312, 0, 80, 2039, 400, 15000, 'xlink3'),
  G('mi250', 'Crimson MI-250', 'Crimson', 'datacenter', 2021, 47.9, 383, 0, 128, 3277, 560, 14000, 'xlink2'),
  G('gx4090', 'Verdant GX 4090', 'Verdant', 'consumer', 2022, 82.6, 165, 330, 24, 1008, 450, 1800, 'pcie'),
  G('dch100', 'Verdant DC-H100', 'Verdant', 'datacenter', 2022, 67, 990, 1979, 80, 3350, 700, 30000, 'xlink4'),
  G('mi300', 'Crimson MI-300X', 'Crimson', 'datacenter', 2023, 163, 1307, 2615, 192, 5300, 750, 18000, 'xlink3'),
  G('dch200', 'Verdant DC-H200', 'Verdant', 'datacenter', 2024, 67, 990, 1979, 141, 4800, 700, 32000, 'xlink4'),
  G('dcb200', 'Verdant DC-B200', 'Verdant', 'datacenter', 2024, 80, 2250, 4500, 192, 8000, 1000, 40000, 'xlink5', { fp4: 9000 }),
  G('gx5090', 'Verdant GX 5090', 'Verdant', 'consumer', 2025, 104.8, 210, 420, 32, 1792, 575, 2200, 'pcie', { fp4: 840 }),
  G('mi355', 'Crimson MI-355X', 'Crimson', 'datacenter', 2025, 157, 2300, 4600, 288, 8000, 1400, 30000, 'xlink4', { fp4: 9200 }),
  G('dcb300', 'Verdant DC-B300', 'Verdant', 'datacenter', 2025, 75, 2500, 5000, 288, 8000, 1200, 45000, 'xlink5', { fp4: 15000 }),
  G('dcr100', 'Verdant DC-R100', 'Verdant', 'datacenter', 2026, 100, 4000, 10000, 288, 13000, 1800, 55000, 'xlink6', { fp4: 25000 })
];
D.links = { pcie: { name: 'PCIe', bw: 32, ovh: 0.09 }, xlink1: { name: 'X-Link 1', bw: 160, ovh: 0.04 }, xlink2: { name: 'X-Link 2', bw: 300, ovh: 0.03 }, xlink3: { name: 'X-Link 3', bw: 600, ovh: 0.02 }, xlink4: { name: 'X-Link 4', bw: 900, ovh: 0.014 }, xlink5: { name: 'X-Link 5', bw: 1800, ovh: 0.01 }, xlink6: { name: 'X-Link 6', bw: 3600, ovh: 0.007 }, xlink7: { name: 'X-Link 7', bw: 7200, ovh: 0.005 } };

// ---------------- other components ----------------
D.cpus = [
  { id: 'c4', name: 'Corix Q4 3.4GHz', socket: 'S1155', year: 2011, cores: 4, lanes: 16, w: 95, price: 220, ramMax: 32 },
  { id: 'c8', name: 'Corix X8 Workstation', socket: 'S2011', year: 2012, cores: 8, lanes: 40, w: 130, price: 900, ramMax: 128 },
  { id: 'cs16', name: 'Xenor S16 Server', socket: 'SP3', year: 2014, cores: 16, lanes: 64, w: 165, price: 1800, ramMax: 1024 },
  { id: 'cs32', name: 'Xenor S32 Server', socket: 'SP3', year: 2017, cores: 32, lanes: 128, w: 200, price: 3500, ramMax: 2048 },
  { id: 'c16d', name: 'Corix R16 Desktop', socket: 'AM4', year: 2017, cores: 16, lanes: 24, w: 105, price: 600, ramMax: 128 },
  { id: 'cs64', name: 'Xenor S64 Server', socket: 'SP5', year: 2020, cores: 64, lanes: 128, w: 280, price: 6500, ramMax: 4096 },
  { id: 'cs128', name: 'Xenor S128 Server', socket: 'SP5', year: 2023, cores: 128, lanes: 160, w: 360, price: 11000, ramMax: 6144 }
];
D.chassis = [
  { id: 'tower', name: 'Desktop-tower', ff: 'desk', sockets: ['S1155', 'AM4'], slots: 2, ram: 4, ru: 0, price: 120, cool: 500, space: 1, year: 2011 },
  { id: 'wtower', name: 'Workstation-tower', ff: 'desk', sockets: ['S2011', 'AM4'], slots: 4, ram: 8, ru: 0, price: 400, cool: 1300, space: 1, year: 2012 },
  { id: 'srv2u', name: 'Server 2U (4 GPU)', ff: 'rack', sockets: ['SP3', 'SP5'], slots: 4, ram: 16, ru: 2, price: 2500, cool: 2600, space: 2, year: 2014 },
  { id: 'srv4u', name: 'Server 4U (8 GPU)', ff: 'rack', sockets: ['SP3', 'SP5'], slots: 8, ram: 32, ru: 4, price: 6000, cool: 6500, space: 4, year: 2016 },
  { id: 'hgx', name: 'X-Board 8-GPU node', ff: 'rack', sockets: ['SP5'], slots: 8, ram: 32, ru: 8, price: 25000, cool: 12000, space: 8, year: 2020, xlinkBoard: true, liquid: false },
  { id: 'rackscale', name: 'Rack-scale 72-GPU system', ff: 'rack', sockets: ['SP5'], slots: 72, ram: 288, ru: 48, price: 400000, cool: 140000, space: 48, year: 2024, xlinkBoard: true, needLiquid: true }
];
D.ramKit = { name: 'DDR-module 16GB', gb: 16, price0: 120, w: 5 }; // price falls over time
D.storage = [
  { id: 'hdd2', name: 'HDD 2TB', tb: 2, price: 90, w: 8, year: 2011, ssd: false },
  { id: 'ssd1', name: 'SSD 1TB', tb: 1, price: 450, w: 5, year: 2012, ssd: true },
  { id: 'hdd16', name: 'HDD 16TB', tb: 16, price: 350, w: 9, year: 2018, ssd: false },
  { id: 'nvme8', name: 'NVMe 8TB', tb: 8, price: 900, w: 12, year: 2020, ssd: true }
];
D.psus = [
  { id: 'p650', name: 'PSU 650W', w: 650, price: 80 }, { id: 'p1200', name: 'PSU 1200W', w: 1200, price: 220 },
  { id: 'p2000', name: 'PSU 2000W', w: 2000, price: 450 }, { id: 'p3600', name: 'Server-PSU 3600W', w: 3600, price: 1100 },
  { id: 'p10k', name: 'Redundante PSU 10kW', w: 10000, price: 4000 }, { id: 'p150k', name: 'Rack-busbar 150kW', w: 150000, price: 30000 }
];
D.nics = [
  { id: 'n1', name: '1 GbE', gbps: 1, price: 0, year: 2011 }, { id: 'n10', name: '10 GbE', gbps: 10, price: 300, year: 2012 },
  { id: 'n100', name: '100G Fabric', gbps: 100, price: 1200, year: 2016 }, { id: 'n400', name: '400G Fabric', gbps: 400, price: 2500, year: 2021 },
  { id: 'n800', name: '800G Fabric', gbps: 800, price: 4000, year: 2024 }
];

// ---------------- buildings & locations ----------------
D.locations = [
  { id: 'nl', name: 'Nederland', energy: 0.22, wage: 1.0, tax: 0.25, land: 1.0, climate: 0.95, infra: 0.95, reg: 0.7 },
  { id: 'us', name: 'Verenigde Staten', energy: 0.12, wage: 1.35, tax: 0.21, land: 0.7, climate: 1.0, infra: 1.0, reg: 0.45 },
  { id: 'ie', name: 'Ierland', energy: 0.24, wage: 1.05, tax: 0.125, land: 1.1, climate: 0.9, infra: 0.85, reg: 0.65 },
  { id: 'no', name: 'Noorwegen', energy: 0.07, wage: 1.3, tax: 0.22, land: 0.8, climate: 0.8, infra: 0.8, reg: 0.6 },
  { id: 'sg', name: 'Singapore', energy: 0.2, wage: 1.1, tax: 0.17, land: 2.0, climate: 1.25, infra: 1.0, reg: 0.5 },
  { id: 'tw', name: 'Taiwan', energy: 0.11, wage: 0.75, tax: 0.2, land: 1.2, climate: 1.15, infra: 0.95, reg: 0.5 },
  { id: 'in', name: 'India', energy: 0.1, wage: 0.35, tax: 0.25, land: 0.4, climate: 1.3, infra: 0.6, reg: 0.55 },
  { id: 'ae', name: 'Emiraten', energy: 0.06, wage: 0.9, tax: 0.09, land: 0.6, climate: 1.45, infra: 0.85, reg: 0.4 }
];
// space = system slots (desk systems take 1, rack servers take ru/2), power kW, staff capacity
D.buildings = [
  { id: 'home', name: 'Thuiskantoor', rent: 0, buy: 0, space: 2, kw: 2.5, staff: 1, cool: 1.0, outage: 0.004, prestige: 0, racks: false },
  { id: 'small', name: 'Klein kantoor', rent: 1800, buy: 0, deposit: 5400, space: 6, kw: 12, staff: 10, cool: 1.1, outage: 0.0015, prestige: 1, racks: false },
  { id: 'large', name: 'Groot kantoor', rent: 9000, deposit: 27000, space: 24, kw: 60, staff: 60, cool: 1.2, outage: 0.001, prestige: 2, racks: true },
  { id: 'lab', name: 'Onderzoekslaboratorium', rent: 30000, deposit: 90000, space: 80, kw: 400, staff: 120, cool: 1.3, outage: 0.0006, prestige: 3, racks: true, research: 1.15 },
  { id: 'hq', name: 'Hoofdkantoor', rent: 220000, deposit: 660000, space: 60, kw: 600, staff: 1500, cool: 1.3, outage: 0.0004, prestige: 5, racks: true, research: 1.05 },
  { id: 'campus', name: 'Research campus', rent: 900000, deposit: 2.7e6, space: 400, kw: 4000, staff: 5000, cool: 1.4, outage: 0.0003, prestige: 7, racks: true, research: 1.3 },
  { id: 'warehouse', name: 'Logistiek centrum', rent: 40000, deposit: 120000, space: 0, kw: 50, staff: 80, cool: 1, outage: 0.001, prestige: 0, racks: false, storage: 200000 }
];
// datacenters are built (capex) — cost per MW by cooling type
D.cooling = {
  air: { name: 'Luchtkoeling', pue: 1.55, capexMW: 9e6, maxRackKW: 25, research: null },
  liquid: { name: 'Vloeistofkoeling', pue: 1.22, capexMW: 12e6, maxRackKW: 130, research: 'cool_liquid' },
  immersion: { name: 'Immersion cooling', pue: 1.06, capexMW: 15e6, maxRackKW: 250, research: 'cool_immersion' }
};

// ---------------- model architectures ----------------
// eff = parameter efficiency per family (lang, vis, aud). mfu = training utilisation. seq = long-context capability (0..1)
D.archs = [
  { id: 'mlp', name: 'MLP', year: 2011, eff: { lang: 0.012, vis: 0.03, aud: 0.02 }, mfu: 0.35, seq: 0.05, gen: false, mods: ['text', 'image'] },
  { id: 'cnn', name: 'CNN', year: 2011, eff: { lang: 0.03, vis: 0.6, aud: 0.25 }, mfu: 0.4, seq: 0.1, gen: false, mods: ['image', 'audio', 'text'] },
  { id: 'rnn', name: 'RNN', year: 2011, eff: { lang: 0.07, vis: 0.03, aud: 0.12 }, mfu: 0.12, seq: 0.15, gen: true, mods: ['text', 'audio'] },
  { id: 'lstm', name: 'LSTM', tech: 'arch_lstm', eff: { lang: 0.17, vis: 0.05, aud: 0.25 }, mfu: 0.15, seq: 0.25, gen: true, mods: ['text', 'audio'] },
  { id: 'gru', name: 'GRU', tech: 'arch_lstm', eff: { lang: 0.16, vis: 0.05, aud: 0.24 }, mfu: 0.17, seq: 0.25, gen: true, mods: ['text', 'audio'] },
  { id: 'enc', name: 'Encoder-only Transformer', tech: 'arch_transformer', eff: { lang: 0.75, vis: 0.5, aud: 0.5 }, mfu: 0.42, seq: 0.5, gen: false, mods: ['text', 'image', 'audio'] },
  { id: 'encdec', name: 'Encoder-decoder Transformer', tech: 'arch_transformer', eff: { lang: 0.85, vis: 0.55, aud: 0.6 }, mfu: 0.4, seq: 0.55, gen: true, mods: ['text', 'image', 'audio'] },
  { id: 'dec', name: 'Decoder-only Transformer', tech: 'arch_decoder', eff: { lang: 1.0, vis: 0.65, aud: 0.65 }, mfu: 0.45, seq: 0.6, gen: true, mods: ['text', 'image', 'audio', 'video'] },
  { id: 'moe', name: 'Mixture of Experts', tech: 'arch_moe', eff: { lang: 1.0, vis: 0.7, aud: 0.7 }, mfu: 0.38, seq: 0.6, gen: true, moe: true, mods: ['text', 'image', 'audio', 'video'] },
  { id: 'ssm', name: 'State Space Model', tech: 'arch_ssm', eff: { lang: 0.93, vis: 0.6, aud: 0.8 }, mfu: 0.47, seq: 0.95, gen: true, linearCtx: true, mods: ['text', 'audio'] },
  { id: 'diff', name: 'Diffusion', tech: 'arch_diffusion', eff: { lang: 0.3, vis: 1.3, aud: 0.9 }, mfu: 0.45, seq: 0.2, gen: true, imageGen: true, mods: ['image', 'audio', 'video'] },
  { id: 'hybrid', name: 'Hybride (Attention+SSM)', tech: 'arch_hybrid', eff: { lang: 1.06, vis: 0.75, aud: 0.8 }, mfu: 0.45, seq: 0.9, gen: true, linearCtx: true, mods: ['text', 'image', 'audio', 'video'] }
];
D.attn = {
  mha: { name: 'Multi-head', q: 1, kv: 1, ctxCost: 1 }, mqa: { name: 'Multi-query', q: 0.975, kv: 0.08, ctxCost: 1, tech: 'attn_mqa' },
  gqa: { name: 'Grouped-query', q: 0.995, kv: 0.15, ctxCost: 1, tech: 'attn_gqa' }, mla: { name: 'Latent attention', q: 1.005, kv: 0.07, ctxCost: 1, tech: 'attn_mla' },
  sparse: { name: 'Sparse', q: 0.985, kv: 0.5, ctxCost: 0.35, tech: 'attn_sparse' }, linear: { name: 'Linear', q: 0.94, kv: 0.05, ctxCost: 0.08, tech: 'attn_linear' }
};
D.posenc = {
  learned: { name: 'Learned', q: 1, ext: 1.0 }, sin: { name: 'Sinusoidal', q: 0.995, ext: 1.3 },
  rope: { name: 'RoPE', q: 1.01, ext: 2, tech: 'pos_rope' }, alibi: { name: 'ALiBi', q: 1.0, ext: 4, tech: 'pos_alibi' }, yarn: { name: 'RoPE+YaRN', q: 1.01, ext: 8, tech: 'pos_yarn' }
};
D.acts = { relu: { name: 'ReLU', q: 1 }, tanh: { name: 'Tanh', q: 0.97 }, gelu: { name: 'GELU', q: 1.015, tech: 'act_gelu' }, swiglu: { name: 'SwiGLU', q: 1.035, tech: 'act_swiglu' } };
D.precisions = {
  fp32: { name: 'FP32', bytes: 4, q: 1, risk: 0 }, fp16: { name: 'FP16', bytes: 2, q: 0.998, risk: 0.08 },
  bf16: { name: 'BF16', bytes: 2, q: 1, risk: 0.01, tech: 'prec_bf16', hw: 'bf16' }, fp8: { name: 'FP8', bytes: 1, q: 0.993, risk: 0.04, tech: 'prec_fp8', hw: 'fp8' },
  fp4: { name: 'FP4', bytes: 0.5, q: 0.975, risk: 0.09, tech: 'prec_fp4', hw: 'fp4' }
};
D.quants = { none: { name: 'Geen', bytes: null, q: 1, speed: 1 }, int8: { name: 'INT8', bytes: 1, q: 0.995, speed: 1.7, tech: 'pt_quant' }, int4: { name: 'INT4', bytes: 0.5, q: 0.975, speed: 2.8, tech: 'pt_quant' } };
D.tokenizers = { char: { name: 'Karakter', eff: 0.5, vocabIdeal: 300 }, word: { name: 'Woord', eff: 0.72, vocabIdeal: 100000 }, bpe: { name: 'BPE', eff: 1, vocabIdeal: 50000, tech: 'tok_bpe' }, sp: { name: 'SentencePiece', eff: 1.02, vocabIdeal: 64000, tech: 'tok_sp', multi: 1.12 }, byte: { name: 'Byte-level BPE', eff: 1.03, vocabIdeal: 128000, tech: 'tok_byte', multi: 1.08 } };
D.optimizers = { sgd: { name: 'SGD', q: 0.72, state: 0 }, mom: { name: 'SGD+Momentum', q: 0.82, state: 4 }, adam: { name: 'Adam', q: 1, state: 8, tech: 'opt_adam' }, adamw: { name: 'AdamW', q: 1.02, state: 8, tech: 'opt_adamw' }, lion: { name: 'Lion', q: 1.01, state: 4, tech: 'opt_lion' }, muon: { name: 'Muon-orthogonal', q: 1.06, state: 4, tech: 'opt_muon' } };
D.schedulers = { const: { name: 'Constant', q: 0.95 }, step: { name: 'Step decay', q: 0.97 }, linear: { name: 'Linear decay', q: 0.985 }, cosine: { name: 'Cosine', q: 1, tech: 'sched_cosine' }, wsd: { name: 'Warmup-Stable-Decay', q: 1.012, tech: 'sched_wsd' } };

// ---------------- benchmarks ----------------
// fam = parameter-efficiency family; mod = required modality; dom = dataset domains that boost it
D.benchCats = [
  { id: 'general', name: 'Algemene intelligentie', fam: 'lang', dom: { text: 1, science: 0.3, reason: 0.3 } },
  { id: 'lang', name: 'Taal', fam: 'lang', dom: { text: 1, multi: 0.5 } },
  { id: 'code', name: 'Coding', fam: 'lang', dom: { code: 1 } },
  { id: 'agentcode', name: 'Agentic coding', fam: 'lang', dom: { code: 0.6, agent: 1, tool: 0.4 }, needs: 'agentic' },
  { id: 'math', name: 'Wiskunde', fam: 'lang', dom: { math: 1, reason: 0.4 } },
  { id: 'reason', name: 'Reasoning', fam: 'lang', dom: { reason: 1, math: 0.4, code: 0.2 } },
  { id: 'science', name: 'Wetenschappelijke kennis', fam: 'lang', dom: { science: 1, text: 0.2 } },
  { id: 'vision', name: 'Vision', fam: 'vis', mod: 'image', dom: { image: 1 } },
  { id: 'audio', name: 'Audio', fam: 'aud', mod: 'audio', dom: { audio: 1 } },
  { id: 'multimodal', name: 'Multimodaliteit', fam: 'vis', mod: 'image', dom: { image: 0.5, video: 0.6, audio: 0.3 } },
  { id: 'tool', name: 'Tool use', fam: 'lang', dom: { tool: 1, agent: 0.4 } },
  { id: 'longctx', name: 'Lange context', fam: 'lang', dom: { text: 0.5 }, ctx: true },
  { id: 'instruct', name: 'Instructies volgen', fam: 'lang', dom: { instruct: 1 }, post: 'sft' },
  { id: 'reliab', name: 'Betrouwbaarheid', fam: 'lang', dom: { science: 0.3 }, qual: true },
  { id: 'halluc', name: 'Hallucinatie-resistentie', fam: 'lang', dom: {}, qual: true },
  { id: 'safety', name: 'Veiligheid', fam: 'lang', dom: { pref: 1 }, post: 'pref' }
];
D.benchGenDiff = [-0.95, -0.5, -0.1, 0.28, 0.6, 0.9, 1.18, 1.45];
D.benchGenName = ['Classic', 'Foundations', 'Reader', 'Expert', 'Frontier', 'Grad-Hard', 'Humanity-X', 'Horizon'];
D.domains = ['text', 'science', 'code', 'math', 'image', 'audio', 'video', 'multi', 'reason', 'tool', 'agent', 'business', 'instruct', 'pref'];
D.domainNames = { text: 'Algemene tekst', science: 'Wetenschap', code: 'Code', math: 'Wiskunde', image: 'Afbeeldingen', audio: 'Audio', video: 'Video', multi: 'Meertalig', reason: 'Redeneren', tool: 'Tool-use', agent: 'Agentic workflows', business: 'Bedrijfsdata', instruct: 'Instructiedata', pref: 'Voorkeursdata' };
// web-like reference mix used for specialisation bonus
D.refMix = { text: 0.55, science: 0.08, code: 0.08, math: 0.03, image: 0.05, audio: 0.02, video: 0.02, multi: 0.07, reason: 0.02, tool: 0.01, agent: 0.01, business: 0.03, instruct: 0.02, pref: 0.01 };

// ---------------- customer segments ----------------
// tam: potential users at full adoption; use: tokens/day mean; sig: log-sd; wtp: €/month; tasks: benchmark weights
D.segments = [
  { id: 'casual', name: 'Incidentele gebruikers', tam: 1.4e9, use: 2500, sig: 1.0, wtp: 4, el: 1.6, exp: -0.15, tasks: { general: 0.5, lang: 0.4, halluc: 0.1 }, feat: { chat: 1, voice: 0.3, imagegen: 0.3 } },
  { id: 'student', name: 'Studenten', tam: 3.5e8, use: 14000, sig: 1.1, wtp: 9, el: 1.5, exp: -0.05, tasks: { general: 0.3, math: 0.25, science: 0.2, lang: 0.15, code: 0.1 }, feat: { chat: 1, files: 0.6, research: 0.4, vision: 0.3 } },
  { id: 'consumer', name: 'Consumenten', tam: 7e8, use: 9000, sig: 1.1, wtp: 15, el: 1.2, exp: 0, tasks: { general: 0.4, lang: 0.3, halluc: 0.15, instruct: 0.15 }, feat: { chat: 1, voice: 0.6, imagegen: 0.6, memory: 0.5, vision: 0.4 } },
  { id: 'dev', name: 'Programmeurs', tam: 3.2e7, use: 160000, sig: 1.3, wtp: 45, el: 0.9, exp: 0.1, tasks: { code: 0.5, agentcode: 0.25, reason: 0.15, tool: 0.1 }, feat: { codeagent: 1, files: 0.5, projects: 0.6, tools: 0.6 } },
  { id: 'power', name: 'Power users', tam: 2.2e7, use: 420000, sig: 1.4, wtp: 90, el: 0.7, exp: 0.15, tasks: { reason: 0.3, general: 0.2, code: 0.2, longctx: 0.15, tool: 0.15 }, feat: { reasoning: 1, research: 0.8, agents: 0.6, memory: 0.5 } },
  { id: 'research', name: 'Onderzoekers', tam: 6e6, use: 220000, sig: 1.2, wtp: 70, el: 0.8, exp: 0.2, tasks: { science: 0.35, math: 0.25, reason: 0.25, longctx: 0.15 }, feat: { research: 1, reasoning: 0.8, files: 0.7 } },
  { id: 'smb', name: 'Zakelijke gebruikers', tam: 1.2e8, use: 40000, sig: 1.0, wtp: 30, el: 1.0, exp: 0.05, tasks: { general: 0.3, instruct: 0.25, reliab: 0.25, lang: 0.2 }, feat: { collab: 1, files: 0.7, projects: 0.5, privacy: 0.6 }, privacy: 0.6 },
  { id: 'ent', name: 'Grote ondernemingen', tam: 2.5e7, use: 65000, sig: 1.0, wtp: 60, el: 0.6, exp: 0.1, tasks: { reliab: 0.3, instruct: 0.2, safety: 0.15, general: 0.2, tool: 0.15 }, feat: { collab: 1, agents: 0.6, privacy: 1, tools: 0.5 }, privacy: 1, ent: true },
  { id: 'agent', name: 'AI-agentgebruikers', tam: 5e6, use: 3.2e6, sig: 1.5, wtp: 220, el: 0.6, exp: 0.25, tasks: { agentcode: 0.35, tool: 0.35, reason: 0.2, longctx: 0.1 }, feat: { agents: 1, computer: 0.8, tools: 1, codeagent: 0.6 } }
];

// ---------------- platform features ----------------
D.features = [
  { id: 'chat', name: 'Normale chat', dev: 30, upkeep: 400, tech: null, mult: 1 },
  { id: 'files', name: 'Bestandsanalyse', dev: 60, upkeep: 800, tech: 'f_files', mult: 1.15 },
  { id: 'reasoning', name: 'Reasoning mode', dev: 120, upkeep: 2500, tech: 'f_reasoning', mult: 1.4, needsReason: true },
  { id: 'research', name: 'Deep research', dev: 200, upkeep: 5000, tech: 'f_research', mult: 1.25, needsReason: true },
  { id: 'codeagent', name: 'Coding agent', dev: 260, upkeep: 6000, tech: 'f_codeagent', mult: 1.35 },
  { id: 'imagegen', name: 'Image generation', dev: 150, upkeep: 4000, tech: 'f_imagegen', mult: 1.1, needsImageGen: true },
  { id: 'voice', name: 'Voice mode', dev: 160, upkeep: 3500, tech: 'f_voice', mult: 1.05, needsMod: 'audio' },
  { id: 'vision', name: 'Vision', dev: 90, upkeep: 1500, tech: 'f_vision', mult: 1.05, needsMod: 'image' },
  { id: 'memory', name: 'Memory', dev: 100, upkeep: 1200, tech: 'f_memory', mult: 1.05 },
  { id: 'computer', name: 'Computer use', dev: 320, upkeep: 8000, tech: 'f_computer', mult: 1.3 },
  { id: 'tools', name: 'Tool use', dev: 110, upkeep: 1500, tech: 'f_tools', mult: 1.08 },
  { id: 'agents', name: 'Custom agents', dev: 240, upkeep: 5000, tech: 'f_agents', mult: 1.2 },
  { id: 'projects', name: 'Project workspaces', dev: 90, upkeep: 1000, tech: 'f_projects', mult: 1.02 },
  { id: 'collab', name: 'Zakelijke samenwerking', dev: 180, upkeep: 3000, tech: 'f_collab', mult: 1.02 },
  { id: 'privacy', name: 'Zakelijke privacy (SSO, geen training)', dev: 140, upkeep: 2500, tech: 'f_collab', mult: 1 }
];
D.levels = [
  { id: 'instant', name: 'Instant', tok: 0.45, skill: -0.1 }, { id: 'standard', name: 'Standard', tok: 1, skill: 0 },
  { id: 'medium', name: 'Medium', tok: 2.2, skill: 0.07, reason: true }, { id: 'high', name: 'High', tok: 4.5, skill: 0.13, reason: true },
  { id: 'xhigh', name: 'Extra High', tok: 9, skill: 0.18, reason: true }, { id: 'research', name: 'Extended Research', tok: 28, skill: 0.25, reason: true }
];

// ---------------- staff ----------------
D.roles = [
  { id: 'res', name: 'AI-researcher', sal: 85000 }, { id: 'ml', name: 'ML-engineer', sal: 80000 },
  { id: 'sw', name: 'Software-engineer', sal: 65000 }, { id: 'hw', name: 'Hardware-engineer', sal: 75000 },
  { id: 'chip', name: 'Chiparchitect', sal: 110000 }, { id: 'hpc', name: 'HPC-engineer', sal: 85000 },
  { id: 'dct', name: 'Datacentertechnicus', sal: 48000 }, { id: 'data', name: 'Data-engineer', sal: 62000 },
  { id: 'mkt', name: 'Marketing', sal: 52000 }, { id: 'sales', name: 'Sales', sal: 58000 },
  { id: 'mgr', name: 'Manager', sal: 95000 }, { id: 'fin', name: 'Financieel specialist', sal: 70000 },
  { id: 'sec', name: 'Securityspecialist', sal: 82000 }, { id: 'annot', name: 'Annotator', sal: 28000 }
];
D.firstNames = ['Sanne', 'Daan', 'Lotte', 'Milan', 'Emma', 'Noah', 'Yara', 'Finn', 'Aisha', 'Lucas', 'Mei', 'Omar', 'Ingrid', 'Ravi', 'Sofia', 'Jonas', 'Lena', 'Kenji', 'Amara', 'Tobias', 'Nadia', 'Victor', 'Priya', 'Hugo', 'Zoë', 'Mateo', 'Freya', 'Ilias', 'Chen', 'Elif'];
D.lastNames = ['de Vries', 'Jansen', 'Bakker', 'Visser', 'Smit', 'Okafor', 'Tanaka', 'Novak', 'Haddad', 'Kowalski', 'Singh', 'Lindqvist', 'Moreau', 'Rossi', 'Kim', 'Ivanova', 'Mensah', 'Costa', 'Schulz', 'Nakamura', 'Patel', 'Larsen', 'Dubois', 'Yilmaz'];

// ---------------- research tree ----------------
// cost in research points (RP); role = which staff generate it; pre = prerequisites; yr = earliest year
function R(id, name, cat, cost, pre, yr, fx, desc, role) { return { id: id, name: name, cat: cat, cost: cost, pre: pre || [], yr: yr || 2012, fx: fx || {}, desc: desc || '', role: role || 'res' }; }
D.research = [
  // architectures
  R('arch_lstm', 'Gated recurrente netwerken', 'Architecturen', 25, [], 2012, {}, 'Ontgrendelt LSTM en GRU.'),
  R('arch_attn', 'Attention-mechanismen', 'Architecturen', 160, ['arch_lstm'], 2014, { mult: { paramEff: 1.04 } }, 'Basis voor transformers.'),
  R('arch_transformer', 'Transformer', 'Architecturen', 600, ['arch_attn'], 2016, {}, 'Encoder-only en encoder-decoder.'),
  R('arch_decoder', 'Decoder-only schaalmodellen', 'Architecturen', 1500, ['arch_transformer'], 2017, {}, 'Generatieve taalmodellen die goed schalen.'),
  R('arch_moe', 'Mixture of Experts', 'Architecturen', 6000, ['arch_decoder', 'par_tensor'], 2019, {}, 'Veel parameters, weinig actieve compute.'),
  R('arch_ssm', 'State Space Models', 'Architecturen', 9000, ['arch_decoder'], 2021, {}, 'Lineaire contextkosten.'),
  R('arch_diffusion', 'Diffusiemodellen', 'Architecturen', 4000, ['arch_transformer'], 2019, {}, 'Beeld- en audiogeneratie.'),
  R('arch_hybrid', 'Hybride architecturen', 'Architecturen', 30000, ['arch_ssm', 'arch_moe'], 2024, {}, 'Combineert attention en SSM.'),
  R('arch_selfdesign', 'Zelfontworpen architecturen', 'Toekomst', 250000, ['arch_hybrid', 'ai_autoresearch'], 2027, { mult: { paramEff: 1.25 } }, 'AI ontwerpt nieuwe architecturen. Ontgrendelt toekomstige architectuurgeneraties.'),
  R('attn_mqa', 'Multi-query attention', 'Architecturen', 1200, ['arch_transformer'], 2018, {}, 'Kleinere KV-cache, goedkopere inferentie.'),
  R('attn_gqa', 'Grouped-query attention', 'Architecturen', 2500, ['attn_mqa'], 2021, {}, 'Bijna MHA-kwaliteit, veel kleinere KV-cache.'),
  R('attn_mla', 'Latent attention', 'Architecturen', 14000, ['attn_gqa'], 2023, {}, 'Gecomprimeerde KV-cache.'),
  R('attn_sparse', 'Sparse attention', 'Architecturen', 3500, ['arch_transformer'], 2019, {}, 'Goedkopere lange context.'),
  R('attn_linear', 'Lineaire attention', 'Architecturen', 5000, ['attn_sparse'], 2020, {}, 'Zeer goedkope context, lagere kwaliteit.'),
  R('pos_rope', 'Rotary positional encoding', 'Architecturen', 1800, ['arch_transformer'], 2020, {}, 'Betere positie-informatie.'),
  R('pos_alibi', 'ALiBi', 'Architecturen', 1600, ['arch_transformer'], 2021, {}, 'Goede extrapolatie naar langere context.'),
  R('pos_yarn', 'Context-extensie (YaRN)', 'Architecturen', 7000, ['pos_rope'], 2023, {}, 'Zeer lange contextvensters.'),
  R('act_gelu', 'GELU-activatie', 'Architecturen', 300, ['arch_attn'], 2016, {}, ''),
  R('act_swiglu', 'Gated linear units (SwiGLU)', 'Architecturen', 2200, ['act_gelu', 'arch_decoder'], 2020, {}, ''),
  // training
  R('opt_adam', 'Adaptieve optimizers (Adam)', 'Training', 40, [], 2012, {}, ''),
  R('opt_adamw', 'Ontkoppelde weight decay (AdamW)', 'Training', 500, ['opt_adam'], 2017, {}, ''),
  R('opt_lion', 'Lion optimizer', 'Training', 4000, ['opt_adamw'], 2023, {}, 'Minder geheugen voor optimizer-state.'),
  R('opt_muon', 'Orthogonale optimizers', 'Training', 18000, ['opt_lion'], 2025, {}, 'Merkbaar efficiëntere training.'),
  R('sched_cosine', 'Cosine learning-rate schedules', 'Training', 120, ['opt_adam'], 2014, {}, ''),
  R('sched_wsd', 'Warmup-Stable-Decay', 'Training', 6000, ['sched_cosine', 'arch_decoder'], 2024, {}, ''),
  R('prec_fp16', 'Mixed precision training', 'Training', 700, ['opt_adam'], 2016, { mult: { trainEff: 1.03 } }, 'Loss scaling maakt FP16 stabieler.'),
  R('prec_bf16', 'BF16 training', 'Training', 1500, ['prec_fp16'], 2019, {}, 'Stabiele 16-bit training (vereist ondersteunende GPU).'),
  R('prec_fp8', 'FP8 training', 'Training', 12000, ['prec_bf16'], 2023, {}, 'Vereist FP8-hardware.'),
  R('prec_fp4', 'FP4 training', 'Training', 45000, ['prec_fp8'], 2025, {}, 'Vereist FP4-hardware.'),
  R('par_data', 'Data parallelism', 'Training', 200, [], 2013, {}, 'Training over meerdere GPU’s.', 'ml'),
  R('par_tensor', 'Tensor parallelism', 'Training', 2000, ['par_data', 'arch_transformer'], 2018, {}, 'Model verdelen over GPU’s binnen een node.', 'ml'),
  R('par_pipeline', 'Pipeline parallelism', 'Training', 2500, ['par_data'], 2018, {}, 'Lagen verdelen over nodes.', 'ml'),
  R('par_zero', 'Sharded optimizer (ZeRO/FSDP)', 'Training', 3500, ['par_data', 'opt_adam'], 2019, {}, 'Optimizer-state verdelen.', 'ml'),
  R('par_expert', 'Expert parallelism', 'Training', 7000, ['arch_moe'], 2020, {}, 'Efficiënte MoE-training.', 'ml'),
  R('ckpt_act', 'Activation checkpointing', 'Training', 600, ['par_data'], 2016, {}, 'Minder geheugen, meer compute.', 'ml'),
  R('scaling_laws', 'Schaalwetten', 'Training', 3000, ['arch_decoder'], 2019, { mult: { trainEff: 1.05 }, forecast: true }, 'Betere voorspellingen van modelkwaliteit.'),
  R('flash_kernels', 'IO-bewuste attention kernels', 'Optimalisatie', 5000, ['arch_transformer', 'sw_engine'], 2021, { mult: { trainEff: 1.12, inferEff: 1.15 } }, '', 'ml'),
  // post-training
  R('pt_sft', 'Supervised fine-tuning', 'Post-training', 400, ['arch_lstm'], 2014, {}, ''),
  R('pt_lora', 'LoRA', 'Post-training', 3000, ['pt_sft', 'arch_transformer'], 2020, {}, 'Goedkope adapters.'),
  R('pt_qlora', 'QLoRA', 'Post-training', 4000, ['pt_lora', 'pt_quant'], 2023, {}, ''),
  R('pt_dpo', 'Preference optimization', 'Post-training', 5000, ['pt_sft', 'arch_decoder'], 2021, {}, 'Betere gebruikerservaring en veiligheid.'),
  R('pt_rl', 'Reinforcement learning voor reasoning', 'Post-training', 25000, ['pt_dpo', 'scaling_laws'], 2023, {}, 'Reasoningmodellen en intelligentieniveaus.'),
  R('pt_distill', 'Distillation', 'Post-training', 2000, ['pt_sft'], 2016, {}, 'Klein model leert van groot model.'),
  R('pt_prune', 'Pruning', 'Post-training', 1200, ['pt_sft'], 2016, {}, ''),
  R('pt_quant', 'Quantization', 'Post-training', 1500, ['arch_attn'], 2017, {}, 'INT8/INT4 inferentie.'),
  R('pt_merge', 'Model merging', 'Post-training', 6000, ['pt_lora'], 2023, {}, ''),
  R('pt_specdec', 'Speculative decoding', 'Post-training', 7000, ['pt_distill', 'arch_decoder'], 2023, {}, ''),
  R('pt_inferopt', 'Inferentie-optimalisatie', 'Optimalisatie', 4000, ['pt_quant', 'sw_engine'], 2021, { mult: { inferEff: 1.25 } }, 'Batching en kernels.', 'ml'),
  R('ai_autoresearch', 'Geautomatiseerd AI-onderzoek', 'Toekomst', 120000, ['pt_rl', 'f_agents'], 2026, { mult: { researchSpeed: 1.3 } }, 'Eigen modellen versnellen onderzoek.'),
  // data
  R('data_dedupe', 'Deduplicatie op schaal', 'Data', 250, [], 2013, {}, '', 'data'),
  R('data_filter', 'Kwaliteitsfilters', 'Data', 900, ['data_dedupe'], 2016, { mult: { dataEff: 1.05 } }, '', 'data'),
  R('data_annot', 'Annotatiepijplijnen', 'Data', 400, [], 2013, {}, 'Instructie- en voorkeursdata maken.', 'data'),
  R('data_synth', 'Synthetische data', 'Data', 8000, ['data_filter', 'pt_distill'], 2022, {}, 'Genereer trainingsdata met eigen modellen.', 'data'),
  R('data_curric', 'Curriculum learning', 'Data', 12000, ['data_synth'], 2024, { mult: { dataEff: 1.08 } }, '', 'data'),
  // platform
  R('f_files', 'Documentbegrip', 'Platform', 1500, ['arch_transformer'], 2019, {}, '', 'sw'),
  R('f_reasoning', 'Reasoning-interface', 'Platform', 3000, ['pt_rl'], 2023, {}, '', 'sw'),
  R('f_research', 'Deep research agents', 'Platform', 9000, ['f_reasoning', 'f_tools'], 2024, {}, '', 'sw'),
  R('f_tools', 'Function calling', 'Platform', 2500, ['arch_decoder'], 2021, {}, '', 'sw'),
  R('f_codeagent', 'Coding agents', 'Platform', 8000, ['f_tools'], 2023, {}, '', 'sw'),
  R('f_imagegen', 'Beeldgeneratie-product', 'Platform', 2000, ['arch_diffusion'], 2021, {}, '', 'sw'),
  R('f_voice', 'Spraakinterface', 'Platform', 3500, ['arch_transformer'], 2021, {}, '', 'sw'),
  R('f_vision', 'Beeldinvoer', 'Platform', 2000, ['arch_transformer'], 2021, {}, '', 'sw'),
  R('f_memory', 'Langetermijngeheugen', 'Platform', 3000, ['f_tools'], 2023, {}, '', 'sw'),
  R('f_computer', 'Computer use', 'Platform', 16000, ['f_codeagent', 'f_vision'], 2024, {}, '', 'sw'),
  R('f_agents', 'Custom agents', 'Platform', 9000, ['f_tools'], 2024, {}, '', 'sw'),
  R('f_projects', 'Workspaces', 'Platform', 1500, ['f_files'], 2022, {}, '', 'sw'),
  R('f_collab', 'Enterprise-samenwerking', 'Platform', 2500, ['f_projects'], 2022, {}, '', 'sw'),
  R('router', 'Modelrouter', 'Platform', 4000, ['arch_decoder'], 2021, {}, 'Automatisch het juiste model kiezen.', 'sw'),
  R('levels', 'Intelligentieniveaus', 'Platform', 5000, ['pt_rl'], 2023, {}, 'Meer inference compute per verzoek.', 'sw'),
  R('autolevel', 'Automatische niveaukeuze', 'Platform', 8000, ['levels', 'router'], 2024, {}, '', 'sw'),
  R('abuse_ml', 'Misbruikdetectie', 'Platform', 1800, ['arch_transformer'], 2019, {}, 'Minder fraude en misbruik op de API.', 'sec'),
  // software
  R('sw_framework', 'Eigen AI-framework', 'Software', 400, [], 2013, { mult: { trainEff: 1.04 } }, '', 'sw'),
  R('sw_engine', 'Training engine', 'Software', 2500, ['sw_framework', 'par_data'], 2017, { mult: { trainEff: 1.08 } }, '', 'sw'),
  R('sw_inference', 'Inference engine', 'Software', 3000, ['sw_engine'], 2019, { mult: { inferEff: 1.15 } }, '', 'sw'),
  R('sw_driver', 'GPU-drivers en compiler', 'Software', 9000, ['chip_gpu'], 2016, { mult: { chipEco: 1.4 } }, 'Ecosysteem voor eigen chips.', 'sw'),
  R('sw_dcos', 'Datacenter-besturingssoftware', 'Software', 6000, ['dc_build'], 2018, { mult: { uptime: 1.5, dcEff: 1.04 } }, '', 'sw'),
  R('cloud_platform', 'Cloudplatform', 'Cloud', 5000, ['sw_dcos'], 2018, {}, 'Verkoop instances, contracten en spot.', 'sw'),
  // hardware & chips
  R('hw_cluster', 'GPU-clustering', 'Hardware', 300, ['par_data'], 2013, { mult: { scale: 1.1 } }, 'Betere schaling over meerdere GPU’s.', 'hw'),
  R('chip_gpu', 'GPU-ontwerp', 'Halfgeleiders', 4000, ['hw_cluster'], 2014, {}, 'Ontwerp eigen GPU’s.', 'hw'),
  R('chip_accel', 'AI-accelerators', 'Halfgeleiders', 12000, ['chip_gpu', 'arch_transformer'], 2017, {}, '', 'hw'),
  R('chip_npu', 'NPU’s', 'Halfgeleiders', 6000, ['chip_accel'], 2018, {}, '', 'hw'),
  R('chip_cpu', 'CPU-ontwerp', 'Halfgeleiders', 6000, ['hw_cluster'], 2014, {}, '', 'hw'),
  R('chip_mem', 'Geheugenchips (HBM)', 'Geheugentechnologie', 15000, ['chip_gpu'], 2018, { mult: { memTech: 1.2 } }, '', 'hw'),
  R('chip_net', 'Netwerkchips', 'Netwerken', 8000, ['hw_cluster'], 2016, { mult: { scale: 1.15 } }, '', 'hw'),
  R('chip_asic', 'Custom ASIC’s', 'Halfgeleiders', 20000, ['chip_accel'], 2020, {}, '', 'hw'),
  R('chiplets', 'Chiplets', 'Halfgeleiders', 18000, ['chip_gpu'], 2019, {}, 'Betere yield bij grote chips.', 'hw'),
  R('pack_25d', '2.5D packaging', 'Halfgeleiders', 10000, ['chip_gpu'], 2016, {}, 'Vereist voor HBM.', 'hw'),
  R('pack_3d', '3D stacking', 'Halfgeleiders', 40000, ['pack_25d', 'chiplets'], 2023, {}, '', 'hw'),
  R('fab_build', 'Fabricage-expertise', 'Halfgeleiders', 30000, ['chip_gpu'], 2016, {}, 'Bouw eigen chipfabrieken.', 'hw'),
  R('fab_euv', 'EUV-lithografie', 'Halfgeleiders', 90000, ['fab_build'], 2019, { mult: { fabYield: 1.1 } }, 'Nodes onder 7 nm in eigen fabs.', 'hw'),
  R('fab_gaa', 'Gate-all-around transistors', 'Halfgeleiders', 200000, ['fab_euv'], 2024, { mult: { chipPerf: 1.08 } }, '', 'hw'),
  R('net_fabric', 'Hoge-bandbreedte fabrics', 'Netwerken', 5000, ['hw_cluster'], 2017, { mult: { scale: 1.12 } }, '', 'hpc'),
  // datacenters & energy
  R('dc_build', 'Datacenterontwerp', 'Datacenters', 1500, ['hw_cluster'], 2014, {}, 'Bouw eigen datacenters.', 'hpc'),
  R('cool_liquid', 'Vloeistofkoeling', 'Koeling', 6000, ['dc_build'], 2018, {}, '', 'hpc'),
  R('cool_immersion', 'Immersion cooling', 'Koeling', 20000, ['cool_liquid'], 2021, {}, '', 'hpc'),
  R('energy_solar', 'Zonne-energie op locatie', 'Energie', 4000, ['dc_build'], 2016, {}, '', 'hpc'),
  R('energy_battery', 'Batterijopslag', 'Energie', 7000, ['energy_solar'], 2019, {}, '', 'hpc'),
  R('energy_smr', 'Eigen energiecentrales (SMR)', 'Energie', 150000, ['energy_battery'], 2027, {}, '', 'hpc'),
  // exotic future
  R('quantum', 'Quantum computing', 'Toekomst', 400000, ['fab_gaa'], 2028, { mult: { researchSpeed: 1.1 } }, '', 'res'),
  R('neuromorphic', 'Neuromorphic computing', 'Toekomst', 300000, ['chip_asic', 'arch_ssm'], 2027, { mult: { inferEff: 1.4 } }, '', 'hw'),
  R('photonic', 'Photonic interconnects', 'Toekomst', 350000, ['chip_net', 'fab_gaa'], 2028, { mult: { scale: 1.3, energyEff: 1.2 } }, '', 'hw'),
  R('robotics', 'Robotica-foundation models', 'Toekomst', 200000, ['arch_hybrid', 'f_computer'], 2027, { robotics: true }, 'Nieuwe markt: robotica.', 'res'),
  R('agi', 'Algemene intelligentie (AGI)', 'Toekomst', 1.2e6, ['arch_selfdesign', 'ai_autoresearch'], 2030, { mult: { researchSpeed: 1.5, paramEff: 1.2 } }, 'Een technologische mijlpaal, geen einde.', 'res'),
  R('asi_1', 'Recursieve zelfverbetering', 'Toekomst', 4e6, ['agi'], 2032, { mult: { researchSpeed: 1.3, dataEff: 1.15 } }, '', 'res')
];

// ---------------- competitors ----------------
D.competitors = [
  { id: 'openfield', name: 'Openfield AI', sectors: ['ai', 'api'], cash: 1e6, aiBudget: 0.9, aggr: 0.8, price: 1.0, open: 0.1, focus: 'frontier', start: 2015, strength: 1.15 },
  { id: 'meridian', name: 'Meridian Labs', sectors: ['ai', 'api'], cash: 4e5, aiBudget: 0.9, aggr: 0.6, price: 1.05, open: 0.05, focus: 'safety', start: 2020, strength: 1.05 },
  { id: 'gigacore', name: 'Gigacore', sectors: ['ai', 'api', 'cloud', 'accel'], cash: 4e10, aiBudget: 0.05, aggr: 0.6, price: 0.9, open: 0.2, focus: 'scale', start: 2012, strength: 1.0, bigtech: true, otherRev: 2e8 },
  { id: 'nimbus', name: 'Nimbus Cloud', sectors: ['cloud', 'ai'], cash: 2e10, aiBudget: 0.03, aggr: 0.5, price: 0.95, open: 0.1, focus: 'cloud', start: 2012, strength: 0.85, bigtech: true, otherRev: 1.5e8 },
  { id: 'hexa', name: 'Hexa Research', sectors: ['ai', 'api'], cash: 2e5, aiBudget: 0.95, aggr: 0.5, price: 0.6, open: 0.95, focus: 'open', start: 2019, strength: 0.85 },
  { id: 'deepriver', name: 'DeepRiver', sectors: ['ai', 'api'], cash: 3e5, aiBudget: 0.95, aggr: 0.9, price: 0.35, open: 0.8, focus: 'efficient', start: 2022, strength: 0.95, effBonus: 1.6 },
  { id: 'quanta', name: 'Quanta Dynamics', sectors: ['ai', 'api'], cash: 1e6, aiBudget: 0.8, aggr: 0.5, price: 1.2, open: 0.0, focus: 'enterprise', start: 2018, strength: 0.75, entFocus: true },
  { id: 'lumen', name: 'Lumen Mobile', sectors: ['ai'], cash: 1.5e10, aiBudget: 0.02, aggr: 0.4, price: 0.8, open: 0.3, focus: 'consumer', start: 2012, strength: 0.7, bigtech: true, otherRev: 2.5e8 },
  { id: 'verdant', name: 'Verdant Systems', sectors: ['gpu'], cash: 2e9, aiBudget: 0.1, aggr: 0.7, price: 1.0, open: 0, focus: 'gpu', start: 2012, strength: 1.0, gpuBrand: 'Verdant', otherRev: 1.2e7 },
  { id: 'crimson', name: 'Crimson Micro', sectors: ['gpu'], cash: 8e8, aiBudget: 0.05, aggr: 0.6, price: 0.85, open: 0, focus: 'gpu', start: 2012, strength: 0.8, gpuBrand: 'Crimson', otherRev: 1.1e7 },
  { id: 'terrafab', name: 'TerraFab Semiconductor', sectors: ['foundry'], cash: 5e9, aiBudget: 0, aggr: 0.5, price: 1.0, open: 0, focus: 'foundry', start: 2012, strength: 1.0, otherRev: 4e7 },
  { id: 'sakura', name: 'Sakura Semi', sectors: ['foundry'], cash: 2e9, aiBudget: 0, aggr: 0.4, price: 0.9, open: 0, focus: 'foundry', start: 2012, strength: 0.75, otherRev: 1.5e7 }
];
D.modelSeriesNames = { openfield: 'Aurora', meridian: 'Sonnetta', gigacore: 'Gemma-X', nimbus: 'Cirrus', hexa: 'Hexaflow', deepriver: 'River', quanta: 'Q-Core', lumen: 'Lumi' };

// ---------------- process nodes (chips) ----------------
// nm, year available at foundries, density MTr/mm², wafer €, mask set €, base D0 defects/cm², power factor
D.nodes = [
  { nm: 28, yr: 2011, dens: 15, wafer: 3000, mask: 2e6, d0: 0.09, pw: 1.0, design: 3e7 },
  { nm: 20, yr: 2014, dens: 22, wafer: 4000, mask: 3e6, d0: 0.11, pw: 0.85, design: 5e7 },
  { nm: 16, yr: 2015, dens: 28, wafer: 5500, mask: 5e6, d0: 0.1, pw: 0.65, design: 8e7 },
  { nm: 10, yr: 2017, dens: 50, wafer: 6500, mask: 8e6, d0: 0.12, pw: 0.52, design: 1.3e8 },
  { nm: 7, yr: 2018, dens: 90, wafer: 9500, mask: 1.2e7, d0: 0.12, pw: 0.42, design: 2.2e8 },
  { nm: 5, yr: 2020, dens: 135, wafer: 16000, mask: 2e7, d0: 0.11, pw: 0.33, design: 3.5e8 },
  { nm: 3, yr: 2022, dens: 200, wafer: 20000, mask: 3.5e7, d0: 0.13, pw: 0.27, design: 5.5e8 },
  { nm: 2, yr: 2025, dens: 280, wafer: 30000, mask: 5e7, d0: 0.15, pw: 0.22, design: 8e8 }
];
D.memTypes = [
  { id: 'gddr5', name: 'GDDR5', yr: 2011, bwPer: 32, gbPer: 1, w: 3, cost: 12, pack: null },
  { id: 'gddr6', name: 'GDDR6', yr: 2018, bwPer: 64, gbPer: 2, w: 3, cost: 10, pack: null },
  { id: 'hbm2', name: 'HBM2', yr: 2016, bwPer: 300, gbPer: 8, w: 6, cost: 120, pack: 'pack_25d' },
  { id: 'hbm3', name: 'HBM3', yr: 2022, bwPer: 820, gbPer: 16, w: 9, cost: 260, pack: 'pack_25d' },
  { id: 'hbm3e', name: 'HBM3e', yr: 2024, bwPer: 1200, gbPer: 36, w: 11, cost: 450, pack: 'pack_25d' },
  { id: 'hbm4', name: 'HBM4', yr: 2026, bwPer: 2000, gbPer: 48, w: 13, cost: 600, pack: 'pack_25d' }
];
D.chipTypes = { gpu: { name: 'GPU', tech: 'chip_gpu' }, accel: { name: 'AI-accelerator', tech: 'chip_accel', tensorMul: 1.5, fp32Mul: 0.2 }, npu: { name: 'NPU', tech: 'chip_npu', tensorMul: 1.3, fp32Mul: 0.1, edge: true }, asic: { name: 'Custom ASIC', tech: 'chip_asic', tensorMul: 1.9, fp32Mul: 0.05 } };

D.difficulties = {
  casual: { name: 'Casual', cash: 15000, priceMult: 0.85, compStr: 0.7, fail: 0.5, churn: 0.7, rate: 0.8, research: 1.3, train: 1.3, events: 0.7, board: false, demand: 1.25 },
  normal: { name: 'Normal', cash: 5000, priceMult: 1, compStr: 1, fail: 1, churn: 1, rate: 1, research: 1, train: 1, events: 1, board: 'soft', demand: 1 },
  realistic: { name: 'Realistic', cash: 5000, priceMult: 1.1, compStr: 1.2, fail: 1.3, churn: 1.2, rate: 1.2, research: 0.85, train: 0.9, events: 1.2, board: 'hard', demand: 0.9 },
  hardcore: { name: 'Hardcore', cash: 3000, priceMult: 1.2, compStr: 1.45, fail: 1.7, churn: 1.4, rate: 1.45, research: 0.7, train: 0.8, events: 1.4, board: 'hard', demand: 0.8 }
};
D.speeds = [0, 0.25, 0.5, 1.25, 2.5, 6.25, 25]; // days per real second
D.speedLabels = ['❚❚', '1×', '2×', '5×', '10×', '25×', '100×'];
