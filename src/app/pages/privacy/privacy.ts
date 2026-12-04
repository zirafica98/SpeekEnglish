import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-privacy',
  imports: [RouterLink],
  template: `
    <div class="page-narrow prose">
      <a routerLink="/" class="btn-link" style="display:inline-block;margin-bottom:12px">← Nazad</a>
      <h1>Privatnost i uslovi korišćenja</h1>
      <p class="muted">Poslednja izmena: 4. decembar 2026.</p>

      <h3>Šta čuvamo</h3>
      <ul>
        <li><b>Nalog:</b> email adresu (i ime/sliku ako se prijaviš Google nalogom) – preko servisa Supabase.</li>
        <li><b>Profil:</b> ime koje upišeš, nivo engleskog, rezultat testa nivoa i podešavanja aplikacije.</li>
        <li><b>Sastanke i treninge:</b> tekst razgovora (transkript), izveštaj i statistiku – da bi video svoj napredak.</li>
        <li><b>Groq ključ:</b> šifrovan u Supabase Vault-u; koristi se samo za tvoje zahteve ka Groq-u.</li>
        <li><b>Potrošnju:</b> broj AI zahteva po danu (samo brojke).</li>
      </ul>

      <h3>Šta ne čuvamo</h3>
      <ul>
        <li><b>Snimke glasa.</b> Snimak se šalje samo na prepoznavanje govora (Groq Whisper) i odmah se odbacuje; čuvamo samo tekst.</li>
        <li>Ne prodajemo i ne delimo podatke, nema reklama ni praćenja.</li>
      </ul>

      <h3>Kome se šalju podaci</h3>
      <ul>
        <li><b>Groq</b> (groq.com) – tvoj govor i tekst razgovora, radi odgovora AI sagovornika. Važe <a href="https://groq.com/privacy-policy/" target="_blank" rel="noopener">Groq pravila</a>, a zahtevi idu preko tvog ključa.</li>
        <li><b>Supabase</b> (baza i prijava, EU – Irska) i <b>Vercel</b> (hosting).</li>
        <li>Glas avatara pravi tvoj pregledač (ili Groq, ako uključiš „Groq AI glas”).</li>
      </ul>

      <h3>Tvoja prava</h3>
      <p>Nalog i sve podatke možeš trajno da obrišeš u svakom trenutku: <a routerLink="/account">Nalog → Obriši nalog</a>. Groq ključ možeš ukloniti u podešavanjima.</p>

      <h3>Uslovi</h3>
      <p>SpeekEnglish je besplatan projekat za vežbu, bez garancija. AI može da pogreši – ispravke i ocene su pomoć, ne zvanična ocena znanja. Ne koristi aplikaciju za lične ili poverljive informacije. 3D modeli su korišćeni pod licencama njihovih autora za nekomercijalnu upotrebu.</p>
    </div>
  `,
})
export class PrivacyPage {}
