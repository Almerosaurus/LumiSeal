import type { LearningSession, UserProfile } from '@/types';

export const DEFAULT_PROFILE: UserProfile = {
  id: 'demo-user',
  email: 'demo@lumiseal.local',
  name: 'Pengajar Muda',
  role: 'Pembelajar Aktif',
  bio: 'Belajar lebih dalam dengan cara menjelaskan konsep kepada Lumi.',
};

export const INITIAL_SESSIONS: LearningSession[] = [
  {
    id: 'session-seed-9',
    topic: 'Rekursi dalam Pemrograman',
    objectives: 'Menjelaskan base case, recursive case, dan risiko stack overflow.',
    difficulty: 'Intermediate',
    documents: [],
    messages: [],
    status: 'completed',
    createdAt: '2026-11-30T16:00:00.000Z',
    completedAt: '2026-11-30T16:18:00.000Z',
    assessment: {
      overall: 89,
      conceptualAccuracy: 92,
      completeness: 86,
      clarity: 90,
      useOfExamples: 88,
      misconceptions: [],
      conceptsToImprove: ['Perbandingan efisiensi rekursi dan iterasi.'],
      recommendations: [
        'Penjelasan base case dan langkah pemecahan masalah sudah sangat runtut.',
      ],
    },
  },
  {
    id: 'session-seed-8',
    topic: 'Hukum Ohm dan Rangkaian Listrik',
    objectives: 'Menjelaskan hubungan tegangan, arus, dan hambatan pada rangkaian seri dan paralel.',
    difficulty: 'Intermediate',
    documents: [],
    messages: [],
    status: 'completed',
    createdAt: '2026-11-29T18:30:00.000Z',
    completedAt: '2026-11-29T18:45:00.000Z',
    assessment: {
      overall: 74,
      conceptualAccuracy: 78,
      completeness: 72,
      clarity: 76,
      useOfExamples: 70,
      misconceptions: [
        'Pembagian arus dan tegangan pada rangkaian paralel masih tertukar.',
      ],
      conceptsToImprove: [
        'Perbedaan kuat arus pada rangkaian seri dan paralel.',
      ],
      recommendations: [
        'Tambahkan analogi aliran air dalam pipa bercabang untuk menjelaskan rangkaian paralel.',
      ],
    },
  },
  {
    id: 'session-seed-7',
    topic: 'Fotosintesis pada Tumbuhan',
    objectives: 'Menjelaskan peran klorofil, cahaya matahari, air, dan CO2 dalam menghasilkan glukosa dan oksigen.',
    difficulty: 'Beginner',
    documents: [
      {
        id: 'doc-seed-1',
        name: 'Biologi_Fotosintesis_Bab3.pdf',
        size: 428190,
        uri: 'mock://Biologi_Fotosintesis_Bab3.pdf',
      },
    ],
    messages: [
      {
        id: 'msg-seed-1',
        sender: 'student',
        text: 'Halo! Aku Lumi. Aku penasaran banget soal Fotosintesis pada Tumbuhan. Menurut kamu, apa hal paling penting yang terjadi di proses ini?',
        createdAt: '2026-11-28T09:00:00.000Z',
        replyType: 'clarify',
      },
      {
        id: 'msg-seed-2',
        sender: 'user',
        text: 'Fotosintesis adalah cara tumbuhan membuat makanan sendiri memakai cahaya matahari, air dari akar, dan karbon dioksida dari udara di dalam daun yang punya klorofil.',
        createdAt: '2026-11-28T09:02:00.000Z',
      },
      {
        id: 'msg-seed-3',
        sender: 'student',
        text: 'Menarik! Contohnya di kehidupan sehari-hari seperti apa ya, misalnya kenapa tanaman di tempat gelap jadi layu?',
        createdAt: '2026-11-28T09:03:00.000Z',
        replyType: 'ask-example',
      },
    ],
    status: 'completed',
    createdAt: '2026-11-28T09:00:00.000Z',
    completedAt: '2026-11-28T09:15:00.000Z',
    assessment: {
      overall: 84,
      conceptualAccuracy: 88,
      completeness: 80,
      clarity: 86,
      useOfExamples: 82,
      misconceptions: [],
      conceptsToImprove: [
        'Membedakan reaksi terang dan reaksi gelap (siklus Calvin) secara ringkas.',
      ],
      recommendations: [
        'Penjelasan sudah runtut dan mudah diikuti. Coba tambahkan satu contoh nyata proses fotosintesis di sekitar rumah.',
      ],
    },
  },
  {
    id: 'session-seed-6',
    topic: 'Hukum Newton tentang Gerak',
    objectives: 'Membedakan Hukum I, II, dan III Newton beserta penerapannya.',
    difficulty: 'Intermediate',
    documents: [],
    messages: [
      {
        id: 'msg-seed-4',
        sender: 'student',
        text: 'Hai! Aku Lumi. Aku masih bingung soal Hukum Newton tentang Gerak. Boleh ceritain mulai dari Hukum I Newton dulu?',
        createdAt: '2026-11-26T14:00:00.000Z',
        replyType: 'clarify',
      },
      {
        id: 'msg-seed-5',
        sender: 'user',
        text: 'Hukum I Newton itu tentang kelembaman, benda diam tetap diam dan benda bergerak tetap bergerak kalau resultan gayanya nol.',
        createdAt: '2026-11-26T14:02:00.000Z',
      },
    ],
    status: 'completed',
    createdAt: '2026-11-26T14:00:00.000Z',
    completedAt: '2026-11-26T14:12:00.000Z',
    assessment: {
      overall: 76,
      conceptualAccuracy: 82,
      completeness: 72,
      clarity: 78,
      useOfExamples: 70,
      misconceptions: [
        'Gaya aksi-reaksi pada Hukum III bekerja pada satu benda yang sama.',
      ],
      conceptsToImprove: [
        'Hubungan massa dan percepatan pada Hukum II Newton (F = m * a).',
      ],
      recommendations: [
        'Penjelasan inti sudah tepat. Sertakan contoh sehari-hari seperti penumpang terdorong saat bus mengerem mendadak.',
      ],
    },
  },
  {
    id: 'session-seed-5',
    topic: 'Persamaan Kuadrat',
    objectives: 'Menjelaskan bentuk umum ax^2 + bx + c = 0, diskriminan, dan cara mencari akar.',
    difficulty: 'Intermediate',
    documents: [],
    messages: [],
    status: 'completed',
    createdAt: '2026-11-24T10:00:00.000Z',
    completedAt: '2026-11-24T10:20:00.000Z',
    assessment: {
      overall: 81,
      conceptualAccuracy: 84,
      completeness: 79,
      clarity: 82,
      useOfExamples: 78,
      misconceptions: [],
      conceptsToImprove: [
        'Makna nilai diskriminan D < 0 terhadap jenis akar persamaan.',
      ],
      recommendations: [
        'Alur pemfaktoran sudah jelas. Tambahkan satu contoh soal saat koefisien a lebih dari 1.',
      ],
    },
  },
  {
    id: 'session-seed-4',
    topic: 'Ikatan Kimia: Ion dan Kovalen',
    objectives: 'Membedakan serah terima elektron pada ikatan ion dan pemakaian bersama elektron pada ikatan kovalen.',
    difficulty: 'Beginner',
    documents: [],
    messages: [],
    status: 'completed',
    createdAt: '2026-11-22T15:10:00.000Z',
    completedAt: '2026-11-22T15:24:00.000Z',
    assessment: {
      overall: 72,
      conceptualAccuracy: 74,
      completeness: 70,
      clarity: 75,
      useOfExamples: 68,
      misconceptions: [
        'Semua senyawa yang larut dalam air dianggap berikatan ion.',
      ],
      conceptsToImprove: [
        'Perbedaan sifat titik didih senyawa ion dan kovalen.',
      ],
      recommendations: [
        'Gunakan contoh garam dapur (NaCl) dan air (H2O) untuk membandingkan kedua ikatan.',
      ],
    },
  },
  {
    id: 'session-seed-3',
    topic: 'Rekursi dalam Pemrograman',
    objectives: 'Menjelaskan pemanggilan fungsi terhadap dirinya sendiri pada kasus faktorial.',
    difficulty: 'Beginner',
    documents: [],
    messages: [],
    status: 'completed',
    createdAt: '2026-11-20T11:00:00.000Z',
    completedAt: '2026-11-20T11:14:00.000Z',
    assessment: {
      overall: 68,
      conceptualAccuracy: 70,
      completeness: 64,
      clarity: 72,
      useOfExamples: 66,
      misconceptions: [
        'Fungsi rekursif bisa berhenti sendiri tanpa kondisi base case yang eksplisit.',
      ],
      conceptsToImprove: [
        'Pentingnya base case agar fungsi berhenti dengan aman.',
      ],
      recommendations: [
        'Mulailah penjelasan rekursi dengan menentukan kondisi berhenti terlebih dahulu.',
      ],
    },
  },
  {
    id: 'session-seed-2',
    topic: 'Hukum Permintaan dan Penawaran',
    objectives: 'Menjelaskan hubungan harga dengan jumlah barang yang diminta dan ditawarkan serta titik keseimbangan.',
    difficulty: 'Beginner',
    documents: [],
    messages: [],
    status: 'completed',
    createdAt: '2026-11-18T13:00:00.000Z',
    completedAt: '2026-11-18T13:16:00.000Z',
    assessment: {
      overall: 79,
      conceptualAccuracy: 80,
      completeness: 76,
      clarity: 82,
      useOfExamples: 78,
      misconceptions: [
        'Pergeseran kurva disamakan dengan pergerakan di sepanjang kurva akibat perubahan harga.',
      ],
      conceptsToImprove: [
        'Faktor non-harga yang menggeser kurva permintaan.',
      ],
      recommendations: [
        'Penjelasan keseimbangan pasar sudah baik. Bedakan perubahan harga dengan perubahan pendapatan.',
      ],
    },
  },
  {
    id: 'session-seed-1',
    topic: 'Fotosintesis pada Tumbuhan',
    objectives: 'Menjelaskan peran cahaya matahari dan klorofil.',
    difficulty: 'Beginner',
    documents: [],
    messages: [],
    status: 'completed',
    createdAt: '2026-11-15T08:30:00.000Z',
    completedAt: '2026-11-15T08:42:00.000Z',
    assessment: {
      overall: 64,
      conceptualAccuracy: 68,
      completeness: 60,
      clarity: 66,
      useOfExamples: 62,
      misconceptions: [
        'Tumbuhan hanya melakukan respirasi di malam hari dan tidak di siang hari.',
      ],
      conceptsToImprove: [
        'Peran karbon dioksida sebagai bahan baku utama glukosa.',
      ],
      recommendations: [
        'Lengkapi penjelasan dengan menyebutkan produk akhir berupa glukosa dan oksigen.',
      ],
    },
  },
];
