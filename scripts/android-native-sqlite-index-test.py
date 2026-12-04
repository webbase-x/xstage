"""Portable FTS4 SQL acceptance; not an Android instrumentation benchmark."""
import sqlite3
import time

def grams(value):
    return " ".join(dict.fromkeys("g" + "x".join(f"{ord(c):x}" for c in value[i:i+3])
                                  for i in range(len(value)-2)))

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE meta(rowid INTEGER PRIMARY KEY,songid TEXT,code TEXT,title TEXT,
                  artist TEXT,ordinal INTEGER,id INTEGER,combined TEXT);
CREATE VIRTUAL TABLE gram USING fts4(tokens);
""")
size = 100000
rows = [(str(i), str(i), "รักเธอเสมอ" if i % 1000 == 0 else "เพลงทดสอบ" + str(i),
         "ศิลปินไทย", i//10, i) for i in range(size)]
db.executemany("INSERT INTO meta(songid,code,title,artist,ordinal,id,combined) VALUES(?,?,?,?,?,?,?)",
               [(*r, " ".join(r[1:4])) for r in rows])
db.executemany("INSERT INTO gram(docid,tokens) VALUES(?,?)",
               [(i+1, grams(" ".join(r[1:4]))) for i,r in enumerate(rows)])
db.commit()
for term in ["รักเธอ", "ทดสอบ123", "ศิลปินไทย", "รัก ไทย", "12345", "ทด", "missing"]:
    words = term.split()
    match = " AND ".join(dict.fromkeys(g for w in words for g in grams(w).split()))
    where = " AND ".join("instr(combined,?)>0" for w in words)
    order = """CASE WHEN code=? THEN 0 WHEN title=? THEN 10 WHEN instr(title,?)=1 THEN 20
               WHEN instr(code,?)=1 THEN 30 WHEN artist=? THEN 40
               WHEN instr(artist,?)=1 THEN 50 ELSE 60 END,ordinal,id"""
    count = db.execute("SELECT COUNT(*) FROM meta WHERE " + where, words).fetchone()
    if not match:
        assert len(term) < 3
        continue
    indexed_count = db.execute("SELECT COUNT(*) FROM gram JOIN meta ON meta.rowid=gram.docid WHERE gram MATCH ? AND " + where, [match]+words).fetchone()
    assert count == indexed_count, (term, count, indexed_count)
    for offset in [0, 5, 10, 99]:
        args = words + [term]*6 + [offset]
        start = time.perf_counter()
        expected = db.execute("SELECT songid FROM meta WHERE "+where+" ORDER BY "+order+" LIMIT 5 OFFSET ?",args).fetchall()
        legacy = (time.perf_counter()-start)*1000
        start = time.perf_counter()
        actual = db.execute("SELECT songid FROM gram JOIN meta ON meta.rowid=gram.docid WHERE gram MATCH ? AND "+where+" ORDER BY "+order+" LIMIT 5 OFFSET ?",[match]+args).fetchall()
        assert expected == actual, (term, offset, expected, actual)
        if offset == 0:
            print(f"{term}: {legacy:.2f}ms scan / {(time.perf_counter()-start)*1000:.2f}ms FTS4 (host only)")
print("PASS: 100,000 songs, Thai substring, count, stable ordering, paging, short-query fallback")
