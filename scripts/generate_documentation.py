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
        self._box(8 * mm, 61 * mm, 46 * mm, 14 * mm, "Auth Entry", "/login /register", WHITE)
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
    canvas.drawString(18 * mm, 10 * mm, "Dokumen teknis - 7 Desember 2026")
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
        ["Versi dokumen", "2.0 - 7 Desember 2026"],
    ]
    story.append(table(metadata, [42 * mm, 132 * mm], header=False))
    story.append(Spacer(1, 8 * mm))
    story.append(
        callout(
            "Status yang didokumentasikan",
            "Autentikasi, protected routes, integrasi API mobile, profil, sesi per akun, dan persistensi offline "
            "telah diimplementasikan pada repository bersama backend OpenAPI v0.3.0. API produksi tetap v0.2.0 "
            "dengan health, student/reply, dan assessment/evaluate sampai versi baru dideploy. Integrasi dua API "
            "kelompok lain, pengujian perangkat, deployment, dan build APK dibedakan sebagai pekerjaan lanjutan.",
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
            "Setelah Register atau Login, alur utama adalah Beranda -> Buat Sesi -> Chat Lumi -> Penilaian -> Progres. "
            "Pengguna dapat memilih tingkat kesulitan dan melampirkan PDF sebagai referensi. Sesi disimpan pada "
            "backend per akun dan dalam cache perangkat dengan antrean sinkronisasi. Chat dan penilaian memakai "
            "API LumiSeal secara remote-first dengan validasi respons dan fallback lokal yang terlihat oleh pengguna."
        )
    )
    story += section("2. Kerangka Aplikasi")
    story += subsection("2.1 Teknologi")
    tech_rows = [
        ["Bagian", "Teknologi", "Kegunaan"],
        ["Aplikasi mobile", "React Native 0.88.1, Expo SDK 58.1.1, TypeScript 6.0.3", "UI dan interaksi Android, iOS, serta web."],
        ["Navigasi", "Expo Router 58.0.34, Stack.Protected dan NativeTabs", "Auth entry, protected app routes, tiga tab, dan parameter sessionId."],
        ["State global", "Zustand 5.1.0 dan AsyncStorage", "Auth, profil, sesi, cache per akun, dan antrean sinkronisasi."],
        ["Token storage", "Expo SecureStore 58.0.3", "Refresh token terenkripsi native; access token hanya di memori."],
        ["Komponen UI", "React Native Paper 5.15.5 dan komponen internal", "Button, card, input, dialog, safe area, dan design tokens."],
        ["Dokumen", "expo-document-picker 58.0.5", "Memilih/deduplikasi PDF; isi PDF belum diparsing dan URI lokal tidak disimpan server."],
        ["API sendiri", "Repository API 0.3.0, produksi 0.2.0, OpenAPI 3.0.3", "Auth, profil, sesi, health, balasan Lumi, dan evaluasi."],
        ["Akses publik", "HTTPS dan Cloudflare Tunnel", "Meneruskan navyseal.stei.site/api ke origin API pada port 80."],
        ["Pengujian", "Jest 30, Node test runner, Testing Library 14", "55 mobile test dan 9 integrasi backend."],
    ]
    story.append(table(tech_rows, [31 * mm, 65 * mm, 78 * mm]))
    story += subsection("2.2 Batas versi yang didokumentasikan")
    story.extend(
        bullets(
            [
                "Register, Login, Beranda, Buat Sesi, Chat, Penilaian, Progres, dan Profil telah tersedia; entry memulihkan sesi lalu mengarahkan pengguna.",
                "Profil dan riwayat berasal dari backend per akun atau cache akun yang sama; mockSessions.ts tidak lagi menjadi sumber data aplikasi.",
                "Mode health produksi yang diverifikasi adalah persona. Keberhasilan API bukan bukti koneksi ke LLM eksternal.",
                "OpenAPI 0.3.0 tersedia pada repository/lokal. Produksi tetap 0.2.0 sampai deployment; dua API kelompok lain belum diintegrasikan karena kontraknya belum diberikan.",
            ]
        )
    )
    story.append(PageBreak())

    story += section("2.3 Struktur folder")
    structure_rows = [
        ["Folder / file", "Isi dan tanggung jawab"],
        ["src/app/_layout.tsx", "Splash, rehydrate cache, restore auth, Root Stack, dan Stack.Protected."],
        ["src/app/index.tsx", "Entry yang mengarahkan signedOut ke /login dan signedIn ke /(tabs)."],
        ["src/app/login.tsx dan register.tsx", "Form autentikasi, validasi, loading, error, dan navigasi akun."],
        ["src/app/(tabs)/", "NativeTabs serta layar Beranda, Progres, dan Profil/Logout."],
        ["src/app/create-session.tsx", "Form dengan batas input, PDF picker, dan sinkronisasi sesi."],
        ["src/app/chat.tsx", "Percakapan remote-first, fallback terlihat, dan antrean penyimpanan."],
        ["src/app/assessment.tsx", "Skor, metrik, miskonsepsi, konsep perbaikan, dan rekomendasi."],
        ["src/components/ui/", "Komponen reusable termasuk SyncNotice dan state antarmuka."],
        ["src/services/", "ApiClient, auth/session services, validators, token storage, dan fallback."],
        ["src/store/", "Auth store, learning store persisten, generation guard, dan selector."],
        ["server/", "Node HTTP, scrypt, token rotation, validasi, OpenAPI, dan JSON store atomik."],
        ["src/theme/, types/, utils/", "Design tokens, kontrak TypeScript, validasi, dan generator ID."],
        ["__tests__/, server/__tests__/", "Sembilan suite mobile dan sembilan integrasi backend."],
    ]
    story.append(table(structure_rows, [55 * mm, 119 * mm]))
    story += subsection("2.4 Alur data")
    story.append(
        p(
            "Layar mengubah Zustand store dan menyimpan snapshot lokal lebih dahulu. SessionService mengirim DTO "
            "ke backend per akun; URI PDF lokal dibuang. StudentService dan AssessmentService memvalidasi respons "
            "API. Timeout, gangguan jaringan, HTTP 5xx, atau respons tidak valid dapat memakai fallback lokal, "
            "sedangkan HTTP 400 dan kegagalan autentikasi ditampilkan. Generation guard mencegah respons lama "
            "menimpa logout atau akun baru."
        )
    )
    story.append(
        Preformatted(
            "ALUR APLIKASI\n"
            "Layar -> Zustand + AsyncStorage -> antrean SessionService -> API /sessions\n\n"
            "CHAT / PENILAIAN\n"
            "Layar -> ApiClient + Bearer -> HTTPS navyseal.stei.site/api\n"
            "      -> response validator -> Zustand; fallback lokal hanya untuk kegagalan yang sesuai",
            styles["DocCode"],
        )
    )
    story.append(
        callout(
            "Perbaikan yang sudah diterapkan",
            "Password memakai scrypt dengan salt; hanya hash token yang disimpan. Refresh token dirotasi dan "
            "logout mencabut access serta refresh token terkait. Penyimpanan JSON memakai antrean mutasi dan "
            "atomic rename. Di mobile, pemeriksaan objek sesi mencegah flag pending hilang ketika pesan baru "
            "dibuat sebelum respons request yang lebih lama tiba.",
        )
    )
    story.append(PageBreak())

    story += section("3. Arsitektur Navigasi")
    story.append(
        p(
            "Navigasi menggunakan file-based routing Expo Router. Root layout menunggu rehydrasi AsyncStorage "
            "dan pemulihan refresh token, kemudian Stack.Protected membatasi route berdasarkan status auth. "
            "Halaman detail menggunakan router.push atau router.replace. Chat dan Penilaian menerima sessionId "
            "untuk menemukan sesi pada store."
        )
    )
    story.append(RouteDiagram())
    story.append(Spacer(1, 4 * mm))
    nav_rows = [
        ["Route", "Navigator / peran", "Perpindahan utama"],
        ["/", "Entry di root Stack", "Restoring -> Login atau /(tabs)."],
        ["/login dan /register", "Route untuk signedOut", "Sukses auth -> /(tabs)."],
        ["/(tabs)", "NativeTabs terproteksi", "Beranda, Progres, dan Profil."],
        ["/(tabs)/progress", "Tab Progres", "Membuka Penilaian berdasarkan sessionId."],
        ["/(tabs)/profile", "Tab Profil", "Profil, ringkasan aktivitas, dan Logout."],
        ["/create-session", "Protected Stack screen", "Beranda -> Buat Sesi -> Chat."],
        ["/chat?sessionId=...", "Protected Stack screen", "Akhiri dan nilai -> replace /assessment."],
        ["/assessment?sessionId=...", "Protected Stack screen", "Menuju Progres atau Beranda."],
    ]
    story.append(table(nav_rows, [45 * mm, 55 * mm, 74 * mm]))
    story += subsection("3.1 Protected routes")
    story.append(
        p(
            "Pengguna signedOut hanya dapat membuka Login/Register; signedIn diarahkan ke Main NativeTabs. "
            "Tabs, create-session, chat, dan assessment dilindungi Stack.Protected, termasuk saat deep link. "
            "Logout menaikkan auth epoch sehingga refresh yang masih berjalan tidak dapat memulihkan sesi lama."
        )
    )
    story.append(PageBreak())

    story += section("4. Daftar Layar")
    screen_rows = [
        ["Layar", "Isi dan fungsi", "Data / endpoint"],
        ["Login", "Email, password, validasi, loading, error, dan pemulihan sesi.", "POST /auth/login dan /auth/refresh pada API 0.3.0."],
        ["Register", "Nama, email, password, validasi, dan pembuatan akun.", "POST /auth/register pada API 0.3.0."],
        ["Beranda", "Sapaan, statistik, sinkronisasi, dan lima sesi terbaru.", "GET /profile dan /sessions; cache akun."],
        ["Buat Sesi", "Input tervalidasi, level, PDF, dan status penyimpanan.", "PUT /sessions/:id; fallback antrean offline."],
        ["Chat Lumi", "Bubble, indikator, input, fallback notice, dan dialog Akhiri.", "POST /student/reply dan sinkronisasi sesi."],
        ["Hasil Penilaian", "Skor, metrik, miskonsepsi, konsep perbaikan, dan rekomendasi.", "POST /assessment/evaluate dan PUT /sessions/:id."],
        ["Progres", "Rata-rata, tren, topik, miskonsepsi, riwayat, dan status sync.", "Selector atas sesi server/cache."],
        ["Profil", "Identitas, email, bio, statistik, dan Logout.", "GET/PATCH /profile; POST /auth/logout."],
    ]
    story.append(table(screen_rows, [31 * mm, 88 * mm, 55 * mm]))
    story += subsection("4.1 Form dan validasi")
    form_rows = [
        ["Aturan", "Perilaku"],
        ["Topik", "Wajib, 3-200 karakter setelah trim; error ditampilkan di bawah input."],
        ["Tujuan belajar", "Wajib, 8-5000 karakter setelah trim."],
        ["Email dan password", "Email dinormalisasi; password Login wajib, Register minimal 8 karakter."],
        ["Tingkat kesulitan", "Beginner/Pemula, Intermediate/Menengah, atau Advanced/Lanjut."],
        ["PDF", "Opsional dan dapat lebih dari satu; duplikat nama+ukuran atau URI dicegah."],
        ["Pesan chat", "Maksimal 20000 karakter; tombol nonaktif saat kosong atau Lumi mengetik."],
        ["Loading/error/empty", "State antarmuka dan SyncNotice untuk cache/fallback/sinkronisasi tersedia."],
    ]
    story.append(table(form_rows, [45 * mm, 129 * mm]))
    story += subsection("4.2 Status kondisi antarmuka")
    story.append(
        p(
            "Beranda dan Progres menampilkan loading, error, data kosong, serta status sinkronisasi. Chat "
            "menampilkan kegagalan service dan penggunaan fallback. Penilaian menampilkan EmptyState jika "
            "sessionId tidak ditemukan. Penolakan auth membersihkan sesi, sedangkan timeout/gangguan jaringan "
            "saat refresh tidak menghapus cache. Integrasi API kelompok lain akan memakai pola timeout/cache "
            "yang sama setelah kontrak tersedia."
        )
    )
    story.append(PageBreak())

    story += section("5. Login dan Autentikasi")
    story.append(
        callout(
            "Status implementasi autentikasi",
            "Seluruh route /auth berikut telah diimplementasikan dan diuji pada backend repository OpenAPI "
            "v0.3.0. Produksi publik masih v0.2.0 dan belum menyediakan route tersebut sampai deployment. "
            "Access token berumur sekitar 15 menit dan refresh token sekitar 30 hari; keduanya opaque dan "
            "hanya hash-nya yang disimpan backend.",
            SUCCESS_LIGHT,
        )
    )
    story += subsection("5.1 Endpoint yang diimplementasikan")
    auth_rows = [
        ["Metode dan route", "Fungsi", "Status"],
        ["POST /auth/register", "Membuat akun dengan nama, email, dan password.", "Tersedia pada repository v0.3.0."],
        ["POST /auth/login", "Memvalidasi kredensial dan mengembalikan access/refresh token.", "Tersedia pada repository v0.3.0."],
        ["POST /auth/refresh", "Merotasi access/refresh token dan menolak reuse.", "Tersedia pada repository v0.3.0."],
        ["POST /auth/logout", "Mencabut access dan refresh token terkait.", "Tersedia pada repository v0.3.0."],
        ["GET /auth/me", "Mengambil pengguna dari Bearer access token.", "Tersedia pada repository v0.3.0."],
    ]
    story.append(table(auth_rows, [48 * mm, 78 * mm, 48 * mm]))
    story += subsection("5.2 Alur aplikasi")
    auth_steps = [
        "Root layout menunggu rehydrasi AsyncStorage dan membaca refresh token dari SecureStore native; web memakai browser storage sebagai fallback pengembangan.",
        "Jika token tersedia, aplikasi memanggil POST /auth/refresh. Sesi valid membuka Main NativeTabs; penolakan auth membuka Login.",
        "Login dan Register memvalidasi form, menampilkan loading/error, lalu menyimpan refresh token baru.",
        "Access token hanya disimpan di memori. ApiClient menambahkan Authorization: Bearer <access-token>.",
        "Respons 401 memicu satu refresh dan satu retry. Penolakan 401 membersihkan sesi; timeout/network/server error tidak menghapus cache.",
        "Logout memanggil POST /auth/logout, mencabut token server, menghapus kredensial/cache akun, dan mengalahkan request lama melalui auth epoch.",
    ]
    for index, item in enumerate(auth_steps, start=1):
        story.append(p(f"{index}. {item}"))
    story += subsection("5.3 Berkas implementasi")
    login_files = [
        ["Berkas", "Tanggung jawab"],
        ["src/app/login.tsx dan register.tsx", "Form autentikasi dan navigasi."],
        ["src/services/apiClient.ts", "Base URL, timeout, validasi, Bearer, refresh, retry, dan error taxonomy."],
        ["src/services/authService.ts dan tokenStorage.ts", "Kontrak auth dan penyimpanan refresh token."],
        ["src/store/useAuthStore.ts", "Status auth, deduplikasi refresh, dan auth epoch."],
        ["server/auth.ts, index.ts, store.ts", "Scrypt, token lifecycle, route auth, dan persistensi atomik."],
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
        ["Versi API", "Repository 0.3.0; produksi 0.2.0; OpenAPI 3.0.3."],
        ["Origin API", "HTTP port 80. aaPanel port 1122 adalah administrasi, bukan API."],
        ["Format", "JSON; Content-Type: application/json untuk POST/PUT/PATCH."],
        ["Metode yang diumumkan CORS", "GET, POST, PUT, PATCH, OPTIONS; header Content-Type dan Authorization."],
        ["Autentikasi v0.3.0", "Bearer opaque token; auth/profile/sessions tersedia pada repository dan menunggu deployment."],
        ["Persistensi backend", "server/data/lumiseal.json dengan password hash, token hash, profil, dan sesi."],
    ]
    story.append(table(api_rows, [52 * mm, 122 * mm]))
    story += subsection("6.2 Endpoint yang tersedia")
    endpoint_rows = [
        ["Endpoint", "Fungsi", "Request dan respons"],
        ["GET /health", "Memeriksa service, port, mode aktif, dan timestamp.", "Tanpa body; 200 berisi ok, service, port, mode, timestamp."],
        ["POST /student/reply", "Menghasilkan satu pertanyaan/balasan Lumi berdasarkan sesi dan riwayat.", "SessionRequest; 200 StudentReply; 400 payload tidak valid."],
        ["POST /assessment/evaluate", "Menilai penjelasan berdasarkan sesi dan transkrip.", "SessionRequest; 200 Assessment; 400 payload tidak valid."],
        ["GET/PATCH /profile", "Membaca atau memperbarui profil pemilik token.", "v0.3.0; Bearer; 200 profile; 401 token tidak valid."],
        ["GET /sessions", "Mengambil seluruh sesi milik pengguna.", "v0.3.0; Bearer; 200 array sessions."],
        ["GET/PUT /sessions/:id", "Membaca atau create/replace sesi dengan ID offline.", "v0.3.0; Bearer; ownership dan validasi diterapkan."],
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
    story.append(PageBreak())
    story += subsection("6.4 Bentuk respons")
    response_rows = [
        ["Schema", "Field dan tipe"],
        ["StudentReply", "text: string. replyType: string enum clarify, probe-deeper, ask-example, check-understanding, atau wrap-up."],
        ["Assessment - skor", "overall, conceptualAccuracy, completeness, clarity, useOfExamples: number dalam rentang 0-100."],
        ["Assessment - daftar", "misconceptions, conceptsToImprove, recommendations: array dengan item string."],
    ]
    story.append(table(response_rows, [43 * mm, 131 * mm]))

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
        ["Pemeriksaan", "Hasil"],
        ["Produksi 3 Desember 2026", "Docs, OpenAPI, health, student/reply, dan assessment/evaluate merespons HTTP 200; mode persona."],
        ["Backend 7 Desember 2026", "9 test Node lulus: auth, rotasi/reuse, logout, profil, ownership, payload, dan persistensi."],
        ["Kontrak repository", "OpenAPI 0.3.0 mencakup Bearer, auth, profile, sessions, dan endpoint v0.2.0 yang kompatibel."],
        ["Batas produksi", "Endpoint v0.3.0 tidak diklaim live sampai backend baru dideploy."],
    ]
    story.append(table(verification_rows, [65 * mm, 109 * mm]))
    story += section("7. Hasil Pengujian Mobile dan Pekerjaan Lanjutan")
    test_rows = [
        ["Pengujian", "Hasil"],
        ["Jest mobile", "9 suite dan 55 test lulus; auth, API, store, sync, selector, service, dan validasi."],
        ["Node backend", "9 integrasi test lulus; auth, ownership, CORS, validasi, dan persistensi restart."],
        ["Lint dan TypeScript", "Mobile dan backend lulus lint/typecheck."],
        ["Expo Doctor", "20/20 pemeriksaan lulus setelah patch Expo 58.1.1 dan Router 58.0.34."],
        ["Web export", "expo export --platform web berhasil mem-bundle seluruh route."],
        ["Build config", "eas.json profile preview APK tervalidasi; build cloud belum dijalankan."],
    ]
    story.append(table(test_rows, [55 * mm, 119 * mm]))
    story += subsection("7.1 Integrasi berikutnya")
    story.extend(
        bullets(
            [
                "Mendeploy backend OpenAPI 0.3.0 ke origin produksi dan mengulang verifikasi auth/profile/sessions melalui HTTPS.",
                "Memperoleh base URL/OpenAPI dan kredensial minimal dua API kelompok lain untuk integrasi fitur nyata dengan timeout/cache/fallback.",
                "Menjalankan uji fungsional pada perangkat fisik dan membangun APK melalui akun Expo/EAS.",
                "Menambahkan parsing/retrieval isi PDF sebagai pekerjaan lanjutan; saat ini hanya metadata yang disimpan dan URI lokal dibuang.",
            ]
        )
    )
    story.append(Spacer(1, 5 * mm))
    story.append(
        p(
            "Sumber verifikasi: kode dan test LumiSeal, OpenAPI repository 0.3.0, serta OpenAPI produksi 0.2.0. "
            "Fitur yang membutuhkan deployment, API kelompok lain, perangkat, atau akun EAS tidak diklaim selesai.",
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
