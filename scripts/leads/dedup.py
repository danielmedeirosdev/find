"""Deduplicação de leads contra a aba Exclusão cumulativa.
Uso: python3 -I dedup.py snapshot.json candidatos.json
candidatos.json: lista de {"nome","numero","fonte",...}
"""
import json, re, sys, unicodedata

STOP = {"banho","e","tosa","pet","shop","petshop","estetica","animal","canina","spa","&","-","|","de","do","da","dos","das","the","centro","studio","salao","sp"}

def norm_phone(s):
    d = re.sub(r"\D", "", s or "")
    while d.startswith("55") and len(d) > 11: d = d[2:]
    if d.startswith("0") and len(d) > 11: d = d[1:]
    return d

def norm_name(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii","ignore").decode().lower()
    s = re.sub(r"[^a-z0-9 ]", " ", s)
    return " ".join(s.split())

def core(s):
    toks = [t for t in norm_name(s).split() if t not in STOP]
    return " ".join(toks)

def main(snap, cand):
    rows = json.load(open(snap))[1:]
    phones = {}; names = {}; cores = {}
    for i, r in enumerate(rows, start=2):
        n = r[0] if r else ""; p = norm_phone(r[1] if len(r) > 1 else "")
        if p: phones.setdefault(p, []).append((i, n))
        names.setdefault(norm_name(n), []).append(i)
        c = core(n)
        if c: cores.setdefault(c, []).append((i, n))
    out = []; seen_p = set(); seen_n = set()
    for c in json.load(open(cand)):
        p = norm_phone(c["numero"]); nn = norm_name(c["nome"]); cc = core(c["nome"])
        hits = []
        if p in phones: hits.append(f"telefone na linha {phones[p]}")
        if nn in names: hits.append(f"nome na linha {names[nn]}")
        if cc and cc in cores: hits.append(f"nome-núcleo '{cc}' ~ {cores[cc]}")
        if p in seen_p or nn in seen_n: hits.append("duplicado na rodada")
        if not re.fullmatch(r"\d{2}9\d{8}", p): hits.append(f"número não é celular válido ({p})")
        seen_p.add(p); seen_n.add(nn)
        out.append({**c, "numero_norm": p, "conflitos": hits})
    for o in out:
        print(("OK   " if not o["conflitos"] else "FORA ") + o["nome"], o["numero_norm"], "; ".join(o["conflitos"]))
    json.dump(out, open(cand.replace(".json", "_checked.json"), "w"), ensure_ascii=False, indent=1)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
