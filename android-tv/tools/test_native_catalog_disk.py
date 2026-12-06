import unittest
import sqlite3
import hashlib
import os
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "android-tv/app/src/main/java/com/webbasex/xstage/NativeCatalogStore.java"

class NativeCatalogDiskContract(unittest.TestCase):
    def test_source_storage_guards(self):
        text = SOURCE.read_text(encoding="utf-8")
        for phrase in ["getFilesDir()", "new byte[BUFFER_SIZE]", "getUsableSpace()", "getFD().sync()", "Os.rename", "OPEN_READONLY", "PRAGMA quick_check(1)", "LIMIT \" + PAGE_SIZE", "verifySource", "Catalog checksum or length mismatch"]:
            self.assertIn(phrase, text)
        self.assertNotIn("192 * 1024", text)
        self.assertLess(text.index("stream(fileId"), text.index("Os.rename"))
        self.assertLess(text.index("Os.rename"), text.index("database = candidate"))

    def test_cloud_revision_contract(self):
        text = SOURCE.read_text(encoding="utf-8")
        self.assertIn("String revision = contentRevision(md5, size);", text)
        self.assertIn('return md5 + "-" + size;', text)
        self.assertIn("activeFile.length() == size", text)
        self.assertIn("md5.equals(hex(digest.digest()))", text)
        self.assertIn("Cloud catalog changed during download", text)
        self.assertLess(text.index("JSONObject latest = verifySource"), text.index("Os.rename"))
        self.assertNotIn('String revision = fileId +', text)

    def test_revision_and_atomic_swap_simulation(self):
        # Host-side transfer model: content comparison, interrupted download,
        # and successful replacement. Does not emulate Android Java or Drive.
        def identity(path):
            h = hashlib.md5()
            with path.open("rb") as f:
                for block in iter(lambda: f.read(131072), b""):
                    h.update(block)
            return (h.hexdigest(), path.stat().st_size)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            local, cloud, part = [root / n for n in ("songs.sqlite3", "cloud.sqlite3", "download.part")]
            for p in (local, cloud):
                p.write_bytes(b"same catalog bytes")
            self.assertEqual(identity(local), identity(cloud))
            cloud.write_bytes(b"new! catalog bytes")
            self.assertEqual(local.stat().st_size, cloud.stat().st_size)
            self.assertNotEqual(identity(local), identity(cloud))
            old = identity(local)
            part.write_bytes(b"new!")
            self.assertNotEqual(identity(part), identity(cloud))
            self.assertEqual(identity(local), old)
            part.write_bytes(cloud.read_bytes())
            self.assertEqual(identity(part), identity(cloud))
            os.replace(part, local)
            self.assertEqual(identity(local), identity(cloud))

    def test_thai_sara_am_and_nullable_metadata_search(self):
        import unicodedata
        source = SOURCE.read_text(encoding="utf-8")
        self.assertIn('normalize(c.getString(2))', source)
        self.assertIn('".search-v5.db"', source)
        self.assertIn("return scanSearch(term, offset)", source)
        self.assertNotIn("compactField(", source)
        db = sqlite3.connect(":memory:")
        try:
            db.execute("CREATE TABLE songs(id INTEGER PRIMARY KEY, code TEXT, title TEXT, artist TEXT, playable INTEGER)")
            rows = [(i, str(i), "น้ำตา "+str(i), None, 1) for i in range(1, 68)]
            rows += [(68, "68", "น้ำตา", None, 0), (69, "69", "รัก", None, 1)]
            db.executemany("INSERT INTO songs VALUES(?,?,?,?,?)", rows)
            term = unicodedata.normalize("NFKC", "น้ำตา")
            fields = ["replace(lower(coalesce("+field+",'')),'ำ','ํา')" for field in ("code","title","artist")]
            combined = "("+"||' '||".join(fields)+")"
            where = "playable=1 AND instr("+combined+",?)>0"
            self.assertEqual(db.execute("SELECT COUNT(*) FROM songs WHERE "+where,(term,)).fetchone()[0],67)
            ids=[]
            for offset in range(0,67,5):
                ids.extend(r[0] for r in db.execute("SELECT id FROM songs WHERE "+where+" ORDER BY id LIMIT 5 OFFSET ?",(term,offset)))
            self.assertEqual(ids,list(range(1,68)))
            # Normalized side index must match the very same rows.
            db.execute("CREATE TABLE meta (songid INTEGER, combined TEXT)")
            db.executemany("INSERT INTO meta VALUES(?,?)", [(row[0], unicodedata.normalize("NFKC", " ".join(str(v or '') for v in row[1:4])).lower()) for row in rows if row[4]])
            self.assertEqual(db.execute("SELECT songid FROM meta WHERE instr(combined,?)>0 ORDER BY songid",(term,)).fetchall(), [(i,) for i in ids])
        finally:
            db.close()

    def test_thai_title_spacing_and_invisible_characters(self):
        import unicodedata
        source = SOURCE.read_text(encoding="utf-8")
        self.assertIn('compact(title)', source)
        self.assertIn("INVISIBLE.matcher", source)
        db = sqlite3.connect(":memory:")
        try:
            db.execute("CREATE TABLE songs(id INTEGER PRIMARY KEY, code TEXT, title TEXT, artist TEXT, playable INTEGER)")
            titles = ["น้ำตาโนราห์","น้ำตา โนราห์","น้ำตา\u200bโนราห์","น้ำตา\u00a0โนราห์","น้ำตา\tโนราห์","น้ำตาเทียน"]
            db.executemany("INSERT INTO songs VALUES(?,?,?,?,1)", [(i,str(i),title,None) for i,title in enumerate(titles,1)])
            fields=[]
            for field in ("code","title","artist"):
                v="replace(lower(coalesce("+field+",'')),'ำ','ํา')"
                for ch in (8203,8204,8205,65279): v="replace("+v+",char("+str(ch)+"),'')"
                for ch in (9,10,13,160,8239,12288): v="replace("+v+",char("+str(ch)+"),' ')"
                fields.append(v)
            combined="("+"||' '||".join(fields+["replace("+v+",' ','')" for v in fields])+")"
            q=unicodedata.normalize("NFKC","น้ำตาโนราห์")
            self.assertEqual(db.execute("SELECT id FROM songs WHERE playable=1 AND instr("+combined+",?)>0 ORDER BY id",(q,)).fetchall(),[(i,) for i in range(1,6)])
        finally:
            db.close()

    def test_ordered_partial_thai_search(self):
        import unicodedata
        source = SOURCE.read_text(encoding="utf-8")
        self.assertIn('searchWords(term)', source)
        self.assertIn("orderedPattern(term)", source)
        db = sqlite3.connect(":memory:")
        try:
            db.execute("CREATE TABLE songs(id INTEGER PRIMARY KEY,title TEXT,alias TEXT)")
            def normalize(v):
                return unicodedata.normalize("NFKC",v).lower()
            def compact(v):
                return ''.join(ch for ch in normalize(v) if ord(ch) not in (32,3656,3657,3658,3659,46,44,95,45,8211,8212,40,41,91,93,123,125,39,8217))
            titles=["น้ำตาโนราห์","เพลงน้ำตา โนราห์ จากแดนใต้","โนราห์รำกลางสายฝน","น้ำตาเทียน","โนราห์กับน้ำตา"]
            db.executemany("INSERT INTO songs VALUES(?,?,?)",[(i,normalize(title),compact(title)) for i,title in enumerate(titles,1)])
            for query,expected in [("โนราห์",[1,2,3,5]),("ตาโนรา",[1,2]),("น้ำตา ราห์",[1,2,5]),("นําตา โนรา",[1,2,5])]:
                words=[compact(word) for word in query.split()]
                where=" AND ".join("instr(alias,?)>0" for word in words)
                order="CASE WHEN alias LIKE ? ESCAPE '!' THEN 0 ELSE 1 END,id"
                pattern="%"+ "%".join(words)+"%"
                rows=[r[0] for r in db.execute("SELECT id FROM songs WHERE "+where+" ORDER BY "+order,words+[pattern])]
                self.assertEqual(sorted(rows),expected)
                if query=="น้ำตา ราห์": self.assertEqual(rows,[1,2,5])
        finally:
            db.close()

    def test_short_query_index_and_startup_contract(self):
        source = SOURCE.read_text(encoding="utf-8")
        self.assertIn("folded_title TEXT", source)
        self.assertIn("new long[PAGE_SIZE]", source)
        self.assertIn("Executors.newFixedThreadPool(4)", source)
        self.assertIn("checks.shutdownNow()", source)
        db = sqlite3.connect(":memory:")
        try:
            db.execute("CREATE TABLE meta(id INTEGER PRIMARY KEY, title TEXT, folded_title TEXT, combined TEXT)")
            db.executemany("INSERT INTO meta VALUES(?,?,?,?)", [(i,"รัก "+str(i),"รัก"+str(i),"รัก"+str(i)) for i in range(1,50969)])
            self.assertEqual(db.execute("SELECT COUNT(*) FROM meta WHERE instr(combined,?)>0",("ร",)).fetchone()[0],50968)
            for offset in (0,5,50965):
                self.assertEqual([r[0] for r in db.execute("SELECT id FROM meta WHERE instr(combined,?)>0 ORDER BY CASE WHEN instr(title,?)=1 THEN 0 WHEN folded_title LIKE ? ESCAPE '!' THEN 1 ELSE 2 END,id LIMIT 5 OFFSET ?",("ร","ร","%ร%",offset))],list(range(offset+1,min(offset+6,50969))))
        finally:
            db.close()

    def test_actual_index_order_and_full_library_short_queries(self):
        import re, json, unicodedata, time
        source = SOURCE.read_text(encoding="utf-8")
        self.assertNotIn("CREATE VIRTUAL TABLE gram", source)
        # Assemble the actual Java SQL expression rather than inventing a
        # second approximation. Java's quoted fragments are JSON-compatible.
        method = source.split("private static String searchOrder(",1)[1].split("private static void appendSearchOrderArgs",1)[0]
        expr = method.split("return ",1)[1].split(";",1)[0]
        parts = re.split(r'\s*\+\s*',expr.strip())
        order = ''.join(json.loads(p) if p.startswith('"') else p.strip() for p in parts)
        self.assertEqual(order.count("?"),10)
        ignored = {32,3656,3657,3658,3659,46,44,95,45,8211,8212,40,41,91,93,123,125,39,8217}
        def normal(v): return unicodedata.normalize("NFKC",v or "").lower()
        def compact(v): return ''.join(ch for ch in v if ord(ch) not in ignored)
        db=sqlite3.connect(":memory:")
        try:
            db.execute("CREATE TABLE meta(id INTEGER PRIMARY KEY, ordinal INTEGER, code TEXT, title TEXT, artist TEXT, combined TEXT, folded_title TEXT)")
            def row(i,title):
                code,title,artist=str(i),normal(title),""
                return i,i,code,title,artist," ".join((code,title,artist,compact(code),compact(title),compact(artist))),compact(title)
            db.executemany("INSERT INTO meta VALUES(?,?,?,?,?,?,?)",(row(i,"รัก "+str(i) if i>5 else ["น้ำตาโนราห์","เพลงน้ำตา โนราห์","โนราห์กับน้ำตา","รัก","รักเธอ"][i-1]) for i in range(1,50969)))
            for query,expected in [("ร",50968),("โนรา",3),("น้ำตา ราห์",3),("ตาโนรา",2)]:
                term=normal(query);words=[compact(w) for w in term.split()]
                where=" AND ".join("instr(combined,?)>0" for w in words)
                count=db.execute("SELECT COUNT(*) FROM meta WHERE "+where,words).fetchone()[0]
                self.assertEqual(count,expected)
                params=words+[term]*9+["%"+"%".join(words)+"%"]
                first=[r[0] for r in db.execute("SELECT id FROM meta WHERE "+where+" ORDER BY "+order+",ordinal,id LIMIT 5 OFFSET ?",params+[0])]
                self.assertTrue(first)
                if query=="น้ำตา ราห์": self.assertEqual(first,[1,2,3])
                if query=="ร":
                    last=[r[0] for r in db.execute("SELECT id FROM meta WHERE "+where+" ORDER BY "+order+",ordinal,id LIMIT 5 OFFSET ?",params+[count-3])]
                    self.assertEqual(len(last),3);self.assertFalse(set(first)&set(last))
        finally: db.close()

    def test_large_disk_database_and_page_queries(self):
        # Host SQLite simulation, not Android instrumentation.
        # Run one file at a time; bounded 64 MiB rows keep even the 2 GiB case
        # below SQLite's maximum individual BLOB length. These are host tests.
        for mib in (193, 500, 1024, 2048):
            with self.subTest(mib=mib):
                self._check_disk_size(mib)

    def _check_disk_size(self, mib):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "songs.sqlite3"
            db = sqlite3.connect(p)
            try:
                db.execute("CREATE TABLE songs(id INTEGER PRIMARY KEY, ordinal INTEGER, web_song_id TEXT, payload TEXT, code TEXT, title TEXT, artist TEXT, playable INTEGER)")
                db.execute("CREATE TABLE padding(data BLOB)")
                chunk_mib = 64
                for amount in [chunk_mib] * (mib // chunk_mib) + ([mib % chunk_mib] if mib % chunk_mib else []):
                    db.execute("INSERT INTO padding VALUES (zeroblob(?))", (amount * 1024 * 1024,))
                db.executemany("INSERT INTO songs VALUES(?,?,?,?,?,?,?,1)", [(i,i,str(i),'{}',str(i),'เพลงทดสอบ','ศิลปิน') for i in range(1,21)])
                db.commit()
                self.assertGreater(p.stat().st_size, mib * 1024 * 1024)
            finally:
                db.close()
            reader = sqlite3.connect(p.as_uri()+"?mode=ro", uri=True)
            try:
                self.assertEqual(reader.execute("PRAGMA quick_check(1)").fetchone()[0],"ok")
                sql = "SELECT id FROM songs WHERE playable=1 AND instr(lower(code)||' '||lower(title)||' '||lower(artist),?)>0 ORDER BY ordinal,id LIMIT 5 OFFSET ?"
                for offset in (0,5,10,15):
                    self.assertEqual([r[0] for r in reader.execute(sql,("เพลง",offset))], list(range(offset+1,offset+6)))
            finally:
                reader.close()

if __name__ == "__main__":
    unittest.main()
