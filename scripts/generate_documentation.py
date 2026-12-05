#!/usr/bin/env python3
"""Generate the main LumiSeal technical documentation PDF."""

from html import escape
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Flowable,
    PageBreak,
    Paragraph,
    Preformatted,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs" / "LumiSeal_Dokumentasi.pdf"

PRIMARY = colors.HexColor("#0F5C6E")
PRIMARY_DARK = colors.HexColor("#0A3E4A")
PRIMARY_LIGHT = colors.HexColor("#D8EFF3")
SECONDARY = colors.HexColor("#E07A5F")
TEXT = colors.HexColor("#10252B")
TEXT_SECONDARY = colors.HexColor("#4B636A")
MUTED = colors.HexColor("#637B82")
LINE = colors.HexColor("#CBD8DC")
LINE_LIGHT = colors.HexColor("#E1EAED")
BACKGROUND = colors.HexColor("#F6F9FA")
SUCCESS_LIGHT = colors.HexColor("#DCF5EB")
WARNING_LIGHT = colors.HexColor("#FEF3C7")
WHITE = colors.white

styles = getSampleStyleSheet()
styles.add(
    ParagraphStyle(
        name="DocTitle",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=25,
        leading=31,
        alignment=TA_LEFT,
        textColor=PRIMARY_DARK,
        spaceAfter=8,
    )
)
styles.add(
    ParagraphStyle(
        name="DocSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=13,
        leading=19,
        textColor=TEXT_SECONDARY,
        spaceAfter=16,
    )
)
styles.add(
    ParagraphStyle(
        name="Section",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=16,
        leading=21,
        textColor=PRIMARY_DARK,
        spaceBefore=0,
        spaceAfter=9,
        keepWithNext=True,
    )
)
styles.add(
    ParagraphStyle(
        name="Subsection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11.5,
        leading=15,
        textColor=PRIMARY,
        spaceBefore=10,
        spaceAfter=5,
        keepWithNext=True,
    )
)
styles.add(
    ParagraphStyle(
        name="DocBody",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=9.4,
        leading=14,
        textColor=TEXT,
        spaceAfter=7,
    )
)
styles.add(
    ParagraphStyle(
        name="Small",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=8,
        leading=11.5,
        textColor=TEXT_SECONDARY,
        spaceAfter=4,
    )
)
styles.add(
    ParagraphStyle(
        name="TableText",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=7.8,
        leading=10.5,
        textColor=TEXT,
        spaceAfter=0,
    )
)
styles.add(
    ParagraphStyle(
        name="TableHeader",
        parent=styles["TableText"],
        fontName="Helvetica-Bold",
        textColor=WHITE,
    )
)
styles.add(
    ParagraphStyle(
        name="DocCode",
        parent=styles["Code"],
        fontName="Courier",
        fontSize=7.2,
        leading=10,
        leftIndent=7,
        rightIndent=7,
        borderPadding=7,
        backColor=colors.HexColor("#F0F5F6"),
        textColor=PRIMARY_DARK,
        spaceBefore=4,
        spaceAfter=8,
    )
)
styles.add(
    ParagraphStyle(
        name="CenteredSmall",
        parent=styles["Small"],
        alignment=TA_CENTER,
    )
)


def p(text, style="DocBody"):
    return Paragraph(escape(text).replace("\n", "<br/>"), styles[style])


def cell(text, header=False):
    return Paragraph(
        escape(str(text)).replace("\n", "<br/>"),
        styles["TableHeader" if header else "TableText"],
    )


def section(title):
    return [p(title, "Section")]


def subsection(title):
    return [p(title, "Subsection")]


def table(rows, widths, header=True):
    data = [
        [cell(value, header and row_index == 0) for value in row]
        for row_index, row in enumerate(rows)
    ]
    result = Table(data, colWidths=widths, repeatRows=1 if header else 0, hAlign="LEFT")
    commands = [
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("GRID", (0, 0), (-1, -1), 0.35, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("ROWBACKGROUNDS", (0, 1 if header else 0), (-1, -1), [WHITE, BACKGROUND]),
    ]
    if header:
        commands.append(("BACKGROUND", (0, 0), (-1, 0), PRIMARY))
    result.setStyle(TableStyle(commands))
    return result


def callout(title, body, background=PRIMARY_LIGHT):
    content = [[p(title, "Subsection")], [p(body, "Small")]]
    result = Table(content, colWidths=[174 * mm])
    result.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), background),
                ("BOX", (0, 0), (-1, -1), 0.6, PRIMARY),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    return result


def bullets(items):
    output = []
    for item in items:
        output.append(Paragraph(escape(item), styles["DocBody"], bulletText="-"))
    return output


class LumiMark(Flowable):
    def __init__(self, size=31 * mm):
        super().__init__()
        self.width = size
        self.height = size

    def draw(self):
        s = self.width
        c = self.canv
        c.setFillColor(PRIMARY_LIGHT)
        c.setStrokeColor(PRIMARY)
        c.setLineWidth(1.4)
        c.circle(s / 2, s / 2, s * 0.47, fill=1, stroke=1)
        c.setFillColor(colors.HexColor("#8FAAB3"))
        c.circle(s / 2, s / 2, s * 0.36, fill=1, stroke=0)
        c.setFillColor(PRIMARY_DARK)
        c.circle(s * 0.40, s * 0.60, s * 0.035, fill=1, stroke=0)
        c.circle(s * 0.60, s * 0.60, s * 0.035, fill=1, stroke=0)
        c.setFillColor(colors.HexColor("#EBF3F5"))
        c.ellipse(s * 0.34, s * 0.28, s * 0.66, s * 0.52, fill=1, stroke=0)
        c.setFillColor(PRIMARY_DARK)
        c.ellipse(s * 0.45, s * 0.43, s * 0.55, s * 0.50, fill=1, stroke=0)
        c.setStrokeColor(SECONDARY)
        c.setLineWidth(2)
        c.line(s * 0.38, s * 0.18, s * 0.62, s * 0.18)


class RouteDiagram(Flowable):
    def __init__(self, width=174 * mm):
        super().__init__()
        self.width = width
        self.height = 103 * mm

    def _box(self, x, y, w, h, title, subtitle="", fill=WHITE):
        c = self.canv
        c.setFillColor(fill)
        c.setStrokeColor(PRIMARY)
        c.setLineWidth(0.8)
        c.roundRect(x, y, w, h, 4, fill=1, stroke=1)
        c.setFillColor(PRIMARY_DARK)
        c.setFont("Helvetica-Bold", 8.5)
        c.drawCentredString(x + w / 2, y + h - 12, title)
        if subtitle:
            c.setFillColor(TEXT_SECONDARY)
            c.setFont("Helvetica", 6.8)
            c.drawCentredString(x + w / 2, y + 7, subtitle)

    def _arrow(self, x1, y1, x2, y2):
        c = self.canv
        c.setStrokeColor(MUTED)
        c.setFillColor(MUTED)
        c.setLineWidth(0.8)
        c.line(x1, y1, x2, y2)
        c.line(x2, y2, x2 - 3, y2 + 4)
        c.line(x2, y2, x2 + 3, y2 + 4)

    def draw(self):
        w = self.width
        center = w / 2
        self._box(center - 31 * mm, 86 * mm, 62 * mm, 14 * mm, "Root Stack", "src/app/_layout.tsx", PRIMARY_LIGHT)
        self._box(8 * mm, 61 * mm, 46 * mm, 14 * mm, "Welcome", "route: /", WHITE)
        self._box(center - 31 * mm, 61 * mm, 62 * mm, 14 * mm, "Main NativeTabs", "route group: /(tabs)", PRIMARY_LIGHT)
        self._box(w - 58 * mm, 61 * mm, 50 * mm, 14 * mm, "Stack Screens", "create, chat, assessment", WHITE)
        self._arrow(center, 86 * mm, 31 * mm, 75 * mm)
        self._arrow(center, 86 * mm, center, 75 * mm)
        self._arrow(center, 86 * mm, w - 33 * mm, 75 * mm)
        tab_w = 47 * mm
        gap = 5 * mm
        start = center - (3 * tab_w + 2 * gap) / 2
        labels = [("Beranda", "index"), ("Progres", "progress"), ("Profil", "profile")]
        for index, (title, subtitle) in enumerate(labels):
            x = start + index * (tab_w + gap)
            self._box(x, 36 * mm, tab_w, 13 * mm, title, subtitle)
            self._arrow(center, 61 * mm, x + tab_w / 2, 49 * mm)
        flow_w = 47 * mm
        start = center - (3 * flow_w + 2 * gap) / 2
        labels = [("Buat Sesi", "validasi + PDF"), ("Chat Lumi", "sessionId"), ("Penilaian", "sessionId")]
        for index, (title, subtitle) in enumerate(labels):
            x = start + index * (flow_w + gap)
            self._box(x, 8 * mm, flow_w, 14 * mm, title, subtitle, WARNING_LIGHT)
            if index < 2:
                c = self.canv
                c.setStrokeColor(SECONDARY)
                c.setLineWidth(1)
                c.line(x + flow_w, 15 * mm, x + flow_w + gap, 15 * mm)
        self.canv.setFillColor(TEXT_SECONDARY)
        self.canv.setFont("Helvetica-Oblique", 7)
        self.canv.drawCentredString(center, 1 * mm, "Alur utama: Beranda -> Buat Sesi -> Chat -> Penilaian -> Progres")


def page_decor(canvas, doc):
    canvas.saveState()
    width, height = A4
    canvas.setStrokeColor(LINE_LIGHT)
    canvas.setLineWidth(0.5)
    canvas.line(18 * mm, height - 14 * mm, width - 18 * mm, height - 14 * mm)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(18 * mm, height - 11 * mm, "LumiSeal | Dokumentasi Aplikasi dan API")
    canvas.drawRightString(width - 18 * mm, 10 * mm, f"Halaman {doc.page}")
    canvas.drawString(18 * mm, 10 * mm, "Dokumen teknis - 3 Desember 2026")
    canvas.restoreState()


def cover(story):
    story.append(Spacer(1, 8 * mm))
    story.append(LumiMark())
    story.append(Spacer(1, 7 * mm))
    story.append(p("Dokumentasi LumiSeal", "DocTitle"))
    story.append(
        p(
            "Kerangka Aplikasi, Navigasi, Layar, Login, dan API Sendiri",
            "DocSubtitle",
        )
    )
    metadata = [
        ["Mata kuliah", "II3140 Pengembangan Aplikasi Web dan Mobile (PWAM)"],
        ["Nama / NIM", "[Isi nama dan NIM anggota]"],
        ["Repository", "https://github.com/Almerosaurus/LumiSeal"],
        ["Base URL API", "https://navyseal.stei.site/api"],
        ["Dokumentasi API", "https://navyseal.stei.site/api/docs"],
        ["Versi dokumen", "1.0 - 3 Desember 2026"],
    ]
    story.append(table(metadata, [42 * mm, 132 * mm], header=False))
    story.append(Spacer(1, 8 * mm))
    story.append(
        callout(
            "Status yang didokumentasikan",
            "Aplikasi mobile dapat dijalankan dan LumiSeal API v0.2.0 tersedia melalui Cloudflare Tunnel. "
            "Endpoint student/reply dan assessment/evaluate telah diverifikasi dengan HTTP 200. "
            "Integrasi API ke klien mobile serta login dibedakan secara eksplisit sebagai pekerjaan lanjutan; "
            "endpoint login yang tercantum adalah kontrak rencana, bukan endpoint yang tersedia pada OpenAPI v0.2.0.",
            SUCCESS_LIGHT,
        )
    )
    story.append(Spacer(1, 8 * mm))
    story.append(
        p(
            "Dokumen ini mengikuti struktur contoh dokumentasi TrainTracker, tetapi isi dan statusnya "
            "disesuaikan dengan kode LumiSeal serta OpenAPI yang berhasil diverifikasi.",
            "Small",
        )
    )
    story.append(PageBreak())


def build_story():
    story = []
    cover(story)

    story += section("1. Ringkasan")
    story.append(
        p(
            "LumiSeal adalah aplikasi mobile bertema Education and Learning Tools yang menerapkan "
            "learning by teaching. Pengguna memperdalam pemahaman dengan menjelaskan suatu topik kepada "
            "Lumi, murid berbentuk anjing laut. Lumi meminta klarifikasi, contoh, dan pendalaman, kemudian "
            "aplikasi menampilkan penilaian atas ketepatan konsep, kelengkapan, kejelasan, dan penggunaan contoh."
        )
    )
    story.append(
        p(
            "Alur utama pengguna adalah Welcome -> Beranda -> Buat Sesi -> Chat Lumi -> Penilaian -> Progres. "
            "Pengguna dapat memilih tingkat kesulitan dan melampirkan PDF sebagai materi referensi. Pada "
            "prototipe mobile, sesi disimpan dalam memori dengan Zustand dan mock services masih tersedia "
            "sebagai fallback pengembangan. LumiSeal API menyediakan balasan Lumi dan evaluasi melalui HTTPS."
        )
    )
    story += section("2. Kerangka Aplikasi")
    story += subsection("2.1 Teknologi")
    tech_rows = [
        ["Bagian", "Teknologi", "Kegunaan"],
        ["Aplikasi mobile", "React Native 0.88.1, Expo SDK 58.1.0, TypeScript 6.0.3", "UI dan interaksi Android, iOS, serta web."],
        ["Navigasi", "Expo Router 58.0.33, Stack dan NativeTabs", "Root stack, tiga tab utama, dan parameter sessionId."],
        ["State global", "Zustand 5.1.0", "Profil, sesi, chat, status penilaian, loading, dan error."],
        ["Komponen UI", "React Native Paper 5.15.5 dan komponen internal", "Button, card, input, dialog, safe area, dan design tokens."],
        ["Dokumen", "expo-document-picker 58.0.5", "Memilih satu atau beberapa PDF; isi PDF belum diparsing oleh klien."],
        ["API sendiri", "LumiSeal API 0.2.0, OpenAPI 3.0.3", "Health check, balasan Lumi, dan evaluasi penjelasan."],
        ["Akses publik", "HTTPS dan Cloudflare Tunnel", "Meneruskan navyseal.stei.site/api ke origin API pada port 80."],
        ["Pengujian", "Jest 30, jest-expo 58, React Native Testing Library 14", "Unit test, component smoke test, dan test navigasi awal."],
    ]
    story.append(table(tech_rows, [31 * mm, 65 * mm, 78 * mm]))
    story += subsection("2.2 Batas versi yang didokumentasikan")
    story.extend(
        bullets(
            [
                "Tujuh layar mobile sudah tersedia; layar Login adalah rancangan tambahan.",
                "Data awal profil dan riwayat berasal dari mockSessions.ts dan belum merepresentasikan akun server.",
                "Mode yang dilaporkan GET /health saat verifikasi adalah persona. Respons API berhasil, tetapi hal ini bukan bukti koneksi ke LLM eksternal.",
                "Fitur login dan integrasi klien dengan API digambarkan sebagai target implementasi agar pembaca dapat membedakan kapabilitas API dan pekerjaan mobile berikutnya.",
            ]
        )
    )
    story.append(PageBreak())

    story += section("2.3 Struktur folder")
    structure_rows = [
        ["Folder / file", "Isi dan tanggung jawab"],
        ["src/app/_layout.tsx", "Root Stack, PaperProvider, SafeAreaProvider, StatusBar, dan splash handling."],
        ["src/app/index.tsx", "Welcome dan pintu masuk ke /(tabs)."],
        ["src/app/(tabs)/", "NativeTabs serta layar Beranda, Progres, dan Profil."],
        ["src/app/create-session.tsx", "Form topik, tujuan, tingkat kesulitan, dan PDF picker."],
        ["src/app/chat.tsx", "Percakapan, indikator mengetik, pengiriman pesan, dan konfirmasi akhir sesi."],
        ["src/app/assessment.tsx", "Skor keseluruhan, metrik, miskonsepsi, konsep perbaikan, dan rekomendasi."],
        ["src/components/ui/", "Komponen reusable: AppButton, AppCard, ScreenContainer, Mascot, state, dan ScoreBar."],
        ["src/services/", "StudentService dan AssessmentService lokal; ApiService mobile merupakan pekerjaan integrasi berikutnya."],
        ["src/store/", "Zustand store dan selector untuk statistik serta progres."],
        ["src/theme/ dan src/types/", "Design tokens dan tipe domain TypeScript."],
        ["src/utils/", "Validasi/helper form dan generator ID unik untuk sesi serta pesan."],
        ["__tests__/ dan test-utils/", "Lima suite Jest dan fixture bersama."],
    ]
    story.append(table(structure_rows, [55 * mm, 119 * mm]))
    story += subsection("2.4 Alur data")
    story.append(
        p(
            "Layar tidak memiliki akses database. Pada prototipe, interaksi layar mengubah Zustand store dan "
            "memanggil StudentService atau AssessmentService lokal. Kontrak API produksi sudah tersedia untuk "
            "menggantikan dua service tersebut melalui satu lapisan ApiService. Pemisahan ini menjaga agar "
            "perubahan sumber data tidak memaksa perubahan pada komponen layar."
        )
    )
    story.append(
        Preformatted(
            "PROTOTIPE MOBILE\n"
            "Layar -> Zustand store -> StudentService / AssessmentService lokal -> layar\n\n"
            "TARGET INTEGRASI API\n"
            "Layar -> ApiService -> HTTPS navyseal.stei.site/api -> Cloudflare Tunnel\n"
            "      -> origin API port 80 -> JSON response -> Zustand store -> layar",
            styles["DocCode"],
        )
    )
    story.append(
        callout(
            "Perbaikan yang sudah diterapkan",
            "Generator ID sekarang menambahkan sequence pada timestamp sehingga dua sesi atau pesan yang "
            "dibuat dalam milidetik yang sama tidak lagi berbagi ID. Validasi form dan deduplikasi PDF juga "
            "diekstrak ke src/utils/createSession.ts agar dapat diuji secara terpisah.",
        )
    )
    story.append(PageBreak())

    story += section("3. Arsitektur Navigasi")
    story.append(
        p(
            "Navigasi menggunakan file-based routing Expo Router. Root layout memasang Stack tanpa header "
            "bawaan. Welcome menggunakan router.replace untuk masuk ke grup /(tabs), sedangkan halaman "
            "detail menggunakan router.push atau router.replace sesuai alur. Chat dan Penilaian menerima "
            "parameter sessionId untuk menemukan sesi pada store."
        )
    )
    story.append(RouteDiagram())
    story.append(Spacer(1, 4 * mm))
    nav_rows = [
        ["Route", "Navigator / peran", "Perpindahan utama"],
        ["/", "Welcome di root Stack", "Mulai Belajar -> replace /(tabs)."],
        ["/(tabs)", "NativeTabs", "Beranda, Progres, dan Profil."],
        ["/(tabs)/progress", "Tab Progres", "Membuka Penilaian berdasarkan sessionId."],
        ["/(tabs)/profile", "Tab Profil", "Profil dan ringkasan aktivitas; Logout direncanakan."],
        ["/create-session", "Root Stack screen", "Beranda -> Buat Sesi -> Chat."],
        ["/chat?sessionId=...", "Root Stack screen", "Akhiri dan nilai -> replace /assessment."],
        ["/assessment?sessionId=...", "Root Stack screen", "Menuju Progres atau Beranda."],
        ["/login (rencana)", "Auth Stack di dalam root Stack", "Belum login -> Login; sukses -> /(tabs)."],
    ]
    story.append(table(nav_rows, [45 * mm, 55 * mm, 74 * mm]))
    story += subsection("3.1 Navigasi setelah login tersedia")
    story.append(
        p(
            "Root layout akan memilih Auth Stack atau Main NativeTabs berdasarkan status pemulihan sesi. "
            "Saat token diperiksa, aplikasi menampilkan loading. Pengguna tanpa sesi diarahkan ke /login; "
            "pengguna dengan sesi valid diarahkan ke /(tabs). Rute utama tidak lagi dapat dibuka tanpa "
            "autentikasi, dan Logout mengembalikan pengguna ke /login."
        )
    )
    story.append(PageBreak())

    story += section("4. Daftar Layar")
    screen_rows = [
        ["Layar", "Isi dan fungsi", "Data / endpoint"],
        ["Welcome", "Maskot, nama produk, penjelasan learning by teaching, tombol Mulai Belajar.", "Tidak membutuhkan API."],
        ["Beranda", "Sapaan, statistik, tombol Mulai Mengajar, dan lima sesi terbaru.", "Zustand; pengambilan data server direncanakan."],
        ["Buat Sesi", "Input topik dan tujuan, pilihan level, serta beberapa PDF dengan hapus/deduplikasi.", "Validasi lokal; pembuatan sesi server direncanakan."],
        ["Chat Lumi", "Riwayat bubble, indikator berpikir, input multiline, kirim, dan dialog Akhiri.", "Target: POST /student/reply."],
        ["Hasil Penilaian", "Skor total, empat metrik, miskonsepsi, konsep perbaikan, dan rekomendasi.", "Target: POST /assessment/evaluate."],
        ["Progres", "Rata-rata, skor tertinggi, tren, perbandingan topik, miskonsepsi, dan riwayat.", "Selector Zustand; persistensi server direncanakan."],
        ["Profil", "Identitas, bio, total sesi, dan sesi selesai.", "Target setelah auth: GET /auth/me."],
        ["Login (rencana)", "Email, password, validasi, loading, pesan error, dan pemulihan sesi.", "Rencana: POST /auth/login dan /auth/refresh."],
    ]
    story.append(table(screen_rows, [31 * mm, 88 * mm, 55 * mm]))
    story += subsection("4.1 Form dan validasi")
    form_rows = [
        ["Aturan", "Perilaku"],
        ["Topik", "Wajib, minimal 3 karakter setelah trim; error ditampilkan di bawah input."],
        ["Tujuan belajar", "Wajib, minimal 8 karakter setelah trim."],
        ["Tingkat kesulitan", "Beginner/Pemula, Intermediate/Menengah, atau Advanced/Lanjut."],
        ["PDF", "Opsional dan dapat lebih dari satu; duplikat berdasarkan nama+ukuran atau URI dicegah."],
        ["Pesan chat", "Tombol kirim nonaktif untuk pesan kosong atau ketika Lumi sedang mengetik."],
        ["Loading/error/empty", "Komponen LoadingState, ErrorState, EmptyState, dan banner error chat tersedia."],
    ]
    story.append(table(form_rows, [45 * mm, 129 * mm]))
    story += subsection("4.2 Status kondisi antarmuka")
    story.append(
        p(
            "Beranda dan Progres memiliki cabang loading, error, dan data kosong. Chat menangkap kegagalan "
            "service dan menampilkan pesan yang dapat dipahami pengguna. Penilaian menampilkan EmptyState "
            "jika sessionId tidak ditemukan atau sesi belum selesai. Penanganan timeout dan cache untuk API "
            "kelompok lain akan ditambahkan bersama integrasi lintas kelompok."
        )
    )
    story.append(PageBreak())

    story += section("5. Login dan Autentikasi")
    story.append(
        callout(
            "Status kontrak login",
            "OpenAPI LumiSeal v0.2.0 belum memiliki endpoint autentikasi. Seluruh route /auth pada bagian "
            "ini adalah rencana kontrak untuk rilis berikutnya dan belum dapat dipanggil. Nama field, masa "
            "berlaku token, serta respons final harus ditetapkan pada OpenAPI sebelum implementasi mobile.",
            WARNING_LIGHT,
        )
    )
    story += subsection("5.1 Endpoint yang direncanakan")
    auth_rows = [
        ["Metode dan route rencana", "Fungsi yang dijanjikan", "Status"],
        ["POST /auth/register", "Membuat akun dengan nama, email, dan password.", "Rencana; belum ada di v0.2.0."],
        ["POST /auth/login", "Memvalidasi kredensial dan mengembalikan access/refresh token.", "Rencana; belum ada di v0.2.0."],
        ["POST /auth/refresh", "Mengganti access token dengan refresh token yang valid.", "Rencana; belum ada di v0.2.0."],
        ["POST /auth/logout", "Mencabut sesi/refresh token pada server.", "Rencana; belum ada di v0.2.0."],
        ["GET /auth/me", "Mengambil profil pengguna yang sedang login.", "Rencana; belum ada di v0.2.0."],
    ]
    story.append(table(auth_rows, [48 * mm, 78 * mm, 48 * mm]))
    story += subsection("5.2 Alur aplikasi yang akan diterapkan")
    auth_steps = [
        "Aplikasi membuka layar loading dan membaca refresh token dari penyimpanan terenkripsi perangkat.",
        "Jika token tersedia, aplikasi memanggil POST /auth/refresh. Sesi valid membuka Main NativeTabs; sesi tidak valid membuka Login.",
        "Form Login memvalidasi format email dan password, lalu memanggil POST /auth/login dengan loading dan pesan error umum.",
        "Access token disimpan di memori; refresh token disimpan dengan mekanisme secure storage. ApiService menambahkan Authorization: Bearer <access-token>.",
        "Respons 401 memicu satu refresh dan satu retry. Jika refresh gagal, token dihapus dan pengguna dikembalikan ke Login.",
        "Logout memanggil POST /auth/logout, menghapus token perangkat, membersihkan state akun, lalu kembali ke Login.",
    ]
    for index, item in enumerate(auth_steps, start=1):
        story.append(p(f"{index}. {item}"))
    story += subsection("5.3 Berkas mobile yang akan ditambahkan")
    login_files = [
        ["Berkas rencana", "Tanggung jawab"],
        ["src/app/login.tsx", "Form Login dan navigasi setelah autentikasi."],
        ["src/services/api.ts", "Base URL, timeout, JSON parsing, Authorization, refresh, retry, dan error mapping."],
        ["src/services/authService.ts", "Fungsi register, login, refresh, logout, dan me."],
        ["src/store/useAuthStore.ts", "Status restoring, signedOut, signedIn, profil, serta token di memori."],
        ["Secure token storage", "Menyimpan refresh token; token tidak ditanam sebagai EXPO_PUBLIC variable."],
    ]
    story.append(table(login_files, [57 * mm, 117 * mm]))
    story.append(PageBreak())

    story += section("6. API Sendiri")
    story += subsection("6.1 Akses dan konvensi")
    api_rows = [
        ["Item", "Nilai"],
        ["Base URL produksi", "https://navyseal.stei.site/api"],
        ["Swagger UI", "https://navyseal.stei.site/api/docs"],
        ["OpenAPI", "https://navyseal.stei.site/api/openapi.json"],
        ["Versi API", "LumiSeal API 0.2.0; OpenAPI 3.0.3"],
        ["Origin API", "HTTP port 80. aaPanel port 1122 adalah administrasi, bukan API."],
        ["Format", "JSON; Content-Type: application/json untuk POST."],
        ["Metode yang diumumkan CORS", "GET, POST, OPTIONS; header Content-Type dan Authorization."],
        ["Autentikasi v0.2.0", "Belum ada security scheme pada OpenAPI; Authorization digunakan setelah auth tersedia."],
    ]
    story.append(table(api_rows, [52 * mm, 122 * mm]))
    story += subsection("6.2 Endpoint yang tersedia")
    endpoint_rows = [
        ["Endpoint", "Fungsi", "Request dan respons"],
        ["GET /health", "Memeriksa service, port, mode aktif, dan timestamp.", "Tanpa body; 200 berisi ok, service, port, mode, timestamp."],
        ["POST /student/reply", "Menghasilkan satu pertanyaan/balasan Lumi berdasarkan sesi dan riwayat.", "SessionRequest; 200 StudentReply; 400 payload tidak valid."],
        ["POST /assessment/evaluate", "Menilai penjelasan berdasarkan sesi dan transkrip.", "SessionRequest; 200 Assessment; 400 payload tidak valid."],
    ]
    story.append(table(endpoint_rows, [43 * mm, 72 * mm, 59 * mm]))
    story += subsection("6.3 SessionRequest")
    request_rows = [
        ["Field", "Tipe / isi"],
        ["session.id", "string; ID sesi."],
        ["session.topic", "string; topik yang diajarkan."],
        ["session.objectives", "string; tujuan belajar."],
        ["session.difficulty", "Beginner, Intermediate, atau Advanced."],
        ["messages", "Array ChatMessage; dapat kosong untuk balasan pembuka."],
        ["ChatMessage", "id, sender, text, createdAt date-time, dan replyType opsional."],
        ["Peran sender", "user adalah pengajar/pemberi penjelasan; student adalah Lumi sebagai murid."],
    ]
    story.append(table(request_rows, [48 * mm, 126 * mm]))
    story += subsection("6.4 Bentuk respons")
    response_rows = [
        ["Schema", "Field dan tipe"],
        ["StudentReply", "text: string. replyType: string enum clarify, probe-deeper, ask-example, check-understanding, atau wrap-up."],
        ["Assessment - skor", "overall, conceptualAccuracy, completeness, clarity, useOfExamples: number. OpenAPI tidak menetapkan nilai minimum/maksimum."],
        ["Assessment - daftar", "misconceptions, conceptsToImprove, recommendations: array dengan item string."],
    ]
    story.append(table(response_rows, [43 * mm, 131 * mm]))
    story.append(PageBreak())

    story += section("6.5 Contoh request dan respons")
    story.append(p("Balasan Lumi", "Subsection"))
    story.append(
        Preformatted(
            "POST https://navyseal.stei.site/api/student/reply\n"
            "Content-Type: application/json\n\n"
            "{\n"
            '  "session": {\n'
            '    "id": "session-1",\n'
            '    "topic": "Fotosintesis",\n'
            '    "objectives": "Menjelaskan peran cahaya dan klorofil.",\n'
            '    "difficulty": "Beginner"\n'
            "  },\n"
            '  "messages": [{\n'
            '    "id": "msg-1", "sender": "user",\n'
            '    "text": "Fotosintesis memakai cahaya dan klorofil.",\n'
            '    "createdAt": "2026-12-03T00:00:00.000Z"\n'
            "  }]\n"
            "}",
            styles["DocCode"],
        )
    )
    story.append(
        Preformatted(
            "200 OK\n"
            "{\n"
            '  "text": "Kalau dipakai di situasi nyata, bagian mana yang paling kelihatan cara kerjanya?",\n'
            '  "replyType": "ask-example"\n'
            "}",
            styles["DocCode"],
        )
    )
    story.append(p("Health check", "Subsection"))
    story.append(
        Preformatted(
            "GET https://navyseal.stei.site/api/health\n\n"
            "200 OK\n"
            '{"ok":true,"service":"lumiseal-api","port":80,"mode":"persona",\n'
            ' "timestamp":"<timestamp server>"}',
            styles["DocCode"],
        )
    )
    story.append(p("Contoh respons penilaian", "Subsection"))
    story.append(
        Preformatted(
            "POST https://navyseal.stei.site/api/assessment/evaluate\n"
            "Body: SessionRequest seperti contoh sebelumnya\n\n"
            "200 OK\n"
            "{\n"
            '  "overall": 50, "conceptualAccuracy": 59,\n'
            '  "completeness": 49, "clarity": 58, "useOfExamples": 35,\n'
            '  "misconceptions": ["Penjelasan masih terlalu singkat."],\n'
            '  "conceptsToImprove": ["Cakupan konsep dan penggunaan contoh."],\n'
            '  "recommendations": ["Lengkapi definisi dan tambahkan contoh."]\n'
            "}",
            styles["DocCode"],
        )
    )
    story += subsection("6.6 Hasil verifikasi API")
    verification_rows = [
        ["Pemeriksaan", "Hasil 3 Desember 2026"],
        ["GET /api/docs dan /api/openapi.json", "HTTP 200; Swagger dan OpenAPI 3.0.3 dapat dibaca."],
        ["GET /api/health", "HTTP 200; service lumiseal-api, port 80, mode persona."],
        ["POST /api/student/reply", "HTTP 200; mengembalikan text dan replyType=ask-example."],
        ["POST /api/assessment/evaluate", "HTTP 200; mengembalikan skor dan seluruh array evaluasi."],
    ]
    story.append(table(verification_rows, [65 * mm, 109 * mm]))
    story.append(PageBreak())
    story += section("7. Hasil Pengujian Mobile dan Pekerjaan Lanjutan")
    test_rows = [
        ["Pengujian", "Hasil"],
        ["Jest", "5 suite dan 22 test lulus; mencakup validasi, PDF, selector, store, services, dan Welcome."],
        ["Coverage terkonfigurasi", "Statement 85,16%; route, mock data, theme, dan types dikecualikan."],
        ["Lint dan TypeScript", "npm run lint dan npx tsc --noEmit lulus."],
        ["Expo Doctor", "20/20 pemeriksaan lulus."],
        ["Web export", "expo export --platform web berhasil mem-bundle seluruh route."],
    ]
    story.append(table(test_rows, [55 * mm, 119 * mm]))
    story += subsection("7.1 Integrasi berikutnya")
    story.extend(
        bullets(
            [
                "Menambahkan EXPO_PUBLIC_API_URL=https://navyseal.stei.site/api dan ApiService dengan timeout, JSON validation, serta pesan error.",
                "Mengganti panggilan mock StudentService dan AssessmentService dengan endpoint produksi sambil mempertahankan fallback yang jelas.",
                "Menetapkan kontrak /auth pada OpenAPI sebelum membangun Login dan protected routes.",
                "Menambahkan uji integrasi mobile-to-API, uji fungsional perangkat, serta integrasi nyata dengan minimal dua API kelompok lain.",
            ]
        )
    )
    story.append(Spacer(1, 5 * mm))
    story.append(
        p(
            "Sumber verifikasi: kode LumiSeal, package.json, OpenAPI 3.0.3 pada /api/openapi.json, "
            "serta respons HTTP endpoint yang disebutkan. Tidak ada endpoint auth atau fitur server lain "
            "yang diasumsikan tersedia tanpa kontrak.",
            "Small",
        )
    )
    return story


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(OUTPUT),
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=19 * mm,
        bottomMargin=17 * mm,
        title="Dokumentasi LumiSeal: Kerangka Aplikasi, Navigasi, Layar, Login, dan API",
        author="Kelompok LumiSeal",
        subject="Dokumentasi teknis aplikasi mobile dan API LumiSeal",
        creator="LumiSeal documentation generator",
    )
    doc.build(build_story(), onFirstPage=page_decor, onLaterPages=page_decor)
    print(f"Generated: {OUTPUT}")


if __name__ == "__main__":
    main()
