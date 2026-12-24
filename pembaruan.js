// ===== FILTER BULAN/TAHUN + TOTAL, DAN NOTIFIKASI JATUH TEMPO =====
const hariIni = () => new Date().toLocaleDateString('en-CA');
const periode = {bayar: hariIni().slice(0, 7), kas: hariIni().slice(0, 7)};
bulan = periode.kas; // dipakai juga oleh PDF
document.getElementById('filter-bulan').closest('.card-3d').style.display = 'none'; // sembunyikan filter lama
const tglID = t => t ? String(t).slice(0, 10).split('-').reverse().join('/') : '-';

function pasangFilter(kunci, tbodyId, render) {
    const bln = Array.from({length: 12}, (_, i) => `<option value="${String(i + 1).padStart(2, '0')}">${new Date(2000, i).toLocaleDateString('id-ID', {month: 'long'})}</option>`).join('');
    document.getElementById(tbodyId).closest('.overflow-x-auto').insertAdjacentHTML('beforebegin', `
    <div class="mb-3 space-y-2">
      <div class="flex flex-wrap gap-2">
        <select id="${kunci}-bln" aria-label="Bulan" class="input-vintage px-3 py-2 text-sm flex-1">${bln}</select>
        <select id="${kunci}-thn" aria-label="Tahun" class="input-vintage px-3 py-2 text-sm"></select>
        <button type="button" id="${kunci}-semua" class="btn-3d-wood px-3 py-2 rounded-xl text-xs font-bold">Keseluruhan</button>
      </div>
      <div id="${kunci}-total" class="grid grid-cols-2 sm:grid-cols-4 gap-2"></div>
    </div>`);
    const el = s => document.getElementById(`${kunci}-${s}`);
    const pilih = () => { periode[kunci] = `${el('thn').value}-${el('bln').value}`; if (kunci === 'kas') bulan = periode.kas; render(); };
    el('bln').onchange = pilih;
    el('thn').onchange = pilih;
    el('semua').onclick = () => { periode[kunci] = ''; if (kunci === 'kas') bulan = ''; render(); };
}
function isiPilihan(kunci, tanggal) {
    const p = periode[kunci], thn = document.getElementById(`${kunci}-thn`);
    const now = Number(hariIni().slice(0, 4));
    const tahun = [...new Set([now, now + 1, Number(p.slice(0, 4)) || now, ...tanggal.map(t => Number(String(t).slice(0, 4))).filter(Boolean)])].sort();
    const terpilih = p.slice(0, 4) || thn.value || String(now);
    thn.innerHTML = tahun.map(t => `<option>${t}</option>`).join('');
    thn.value = terpilih;
    const bln = document.getElementById(`${kunci}-bln`);
    bln.value = p.slice(5) || bln.value || hariIni().slice(5, 7);
    if (!bln.value) bln.value = hariIni().slice(5, 7);
}
const kotak = (label, nilai) => `<div class="p-2 rounded-xl border border-bali-gold/40 bg-bali-lontar/70"><p class="text-xs text-bali-woodLight">${label}</p><p class="font-bold text-sm">${formatRupiah(nilai)}</p></div>`;
const jumlahkan = l => l.reduce((s, x) => s + Number(x.nominal), 0);

function tampilTersaring(kunci, daftar, kolomTgl, render, tbodyId, kolom) {
    const semua = db[daftar], p = periode[kunci];
    const data = semua.filter(x => !p || String(x[kolomTgl]).startsWith(p))
        .sort((a, b) => String(a[kolomTgl]).localeCompare(String(b[kolomTgl])));
    isiPilihan(kunci, semua.map(x => x[kolomTgl]));
    db[daftar] = data;
    try { render(); } finally { db[daftar] = semua; }
    if (!data.length) document.getElementById(tbodyId).innerHTML = `<tr><td colspan="${kolom}" class="text-center py-6 text-xs">Tidak ada data untuk ${namaBulan(p)}.</td></tr>`;
    document.getElementById(`${kunci}-semua`).className = `${p ? 'btn-3d-wood' : 'btn-3d-gold'} px-3 py-2 rounded-xl text-xs font-bold`;
    return data;
}

const bayarAsli = renderPembayaran;
renderPembayaran = function () {
    const d = tampilTersaring('bayar', 'pembayaran', 'jatuhTempo', bayarAsli, 'tbody-pembayaran', 7);
    document.getElementById('bayar-total').innerHTML =
        kotak(`Total ${namaBulan(periode.bayar)}`, jumlahkan(d)) +
        kotak('Total Garase', jumlahkan(d.filter(x => x.kategori === 'Garase'))) +
        kotak('Total Ruko', jumlahkan(d.filter(x => x.kategori === 'Ruko'))) +
        kotak('Sudah masuk arus kas', jumlahkan(d.filter(x => x.masukArusKas)));
};
const kasDasar = renderArusKas;
renderArusKas = function () {
    tampilTersaring('kas', 'arusKas', 'tanggal', kasDasar, 'tbody-aruskas', 7);
    const r = ringkas(periode.kas);
    document.getElementById('kas-total').innerHTML =
        kotak('Saldo awal', r.awal) + kotak('Pemasukan', r.masuk) + kotak('Pengeluaran', r.keluar) + kotak('Saldo akhir', r.akhir);
};
pasangFilter('bayar', 'tbody-pembayaran', () => renderPembayaran());
pasangFilter('kas', 'tbody-aruskas', () => renderArusKas());

// Sewa dianggap bulanan: jatuh tempo berikutnya = bulan setelah pembayaran terakhir
function tempoBerikut(p) {
    const bayar = db.pembayaran.filter(b => b.penyewaId === p.id && b.jatuhTempo).map(b => String(b.jatuhTempo).slice(0, 10)).sort();
    const awal = String(p.jatuhTempo || bayar[0] || '').slice(0, 10);
    const akhir = bayar[bayar.length - 1];
    if (!awal || !akhir || akhir.slice(0, 7) < awal.slice(0, 7)) return awal;
    const [y, m] = akhir.split('-').map(Number); // m = indeks bulan berikutnya
    const hari = Math.min(Number(awal.slice(8)), new Date(y, m + 1, 0).getDate());
    return new Date(y, m, hari).toLocaleDateString('en-CA');
}
const berandaAsli = renderBeranda;
renderBeranda = function () {
    berandaAsli();
    const today = new Date(hariIni() + 'T00:00');
    const list = db.penyewa.map(p => ({p, tgl: tempoBerikut(p)}))
        .filter(x => x.tgl && Math.round((new Date(x.tgl + 'T00:00') - today) / 86400000) <= 3)
        .sort((a, b) => a.tgl.localeCompare(b.tgl));
    document.getElementById('badge-notif-count').textContent = `${list.length} Pengingat`;
    document.getElementById('list-notifikasi').innerHTML = list.length ? list.map(({p, tgl}) => {
        const pesan = encodeURIComponent(`Om Swastyastu / Halo Bapak/Ibu ${p.nama},\n\nKami mengingatkan jatuh tempo sewa *${p.kategori} No. ${p.nomor}* pada *${tglID(tgl)}*.\n\nTerima kasih.`);
        return `<div class="p-3 rounded-xl bg-amber-50 border border-bali-terracotta/40 flex items-center justify-between gap-3">
          <div><p class="font-bold">${p.kategori} ${p.nomor}</p><p class="text-xs ${tgl < hariIni() ? 'text-bali-terracotta font-bold' : ''}">Jatuh tempo ${tglID(tgl)}</p></div>
          <a href="https://wa.me/${formatWA(p.hp)}?text=${pesan}" target="_blank" class="btn-3d-emerald px-3 py-2 rounded-xl text-xs font-bold"><i class="fa-brands fa-whatsapp"></i> Ingatkan</a>
        </div>`;
    }).join('') : '<p class="col-span-full text-center py-4 text-sm">Tidak ada jatuh tempo dalam 3 hari ke depan.</p>';
};
renderAll();

// Setelah menyimpan, tampilkan bulan dari data yang baru diinput
const simpanBayarAsli = simpanPembayaran;
simpanPembayaran = async function (e, kategori) {
    const tgl = document.getElementById(kategori === 'Garase' ? 'bg-tempo' : 'br-tempo').value;
    const n = db.pembayaran.length;
    await simpanBayarAsli(e, kategori);
    if (db.pembayaran.length > n) { periode.bayar = tgl.slice(0, 7); renderPembayaran(); }
};
const simpanKasAsli = simpanArusKas;
simpanArusKas = async function (e) {
    const tgl = document.getElementById('ak-tanggal').value;
    const n = db.arusKas.length;
    await simpanKasAsli(e);
    if (db.arusKas.length > n) { periode.kas = bulan = tgl.slice(0, 7); renderArusKas(); }
};
