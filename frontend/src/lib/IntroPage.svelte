<script>
  export let onStart;
</script>

<div class="intro-container">
  <div class="intro-scroll">
    <div class="intro-content">
    <div class="icon">
      <svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
        <path d="M12 6v12"></path>
        <path d="M8 9h8"></path>
      </svg>
    </div>

    <h1>Scrutatio Online</h1>

    <h2 class="subheadline">Bijbelstudie door kruisverwijzingen</h2>

    <p class="intro-text">
      Lees uw papieren Bijbel en tik hier de verzen die u treffen aan.
      Scrutatio Online toont de kruisverwijzingen bij elk vers,
      zodat u van vers naar vers de samenhang van de Schrift ontdekt.
    </p>

    <ul class="how">
      <li><span class="n">1</span> Tik op een vers om de verwijzingen te zien</li>
      <li><span class="n">2</span> Blader door naar gerelateerde verzen</li>
      <li><span class="n">3</span> Duik steeds dieper de tekst in</li>
    </ul>

    <p class="intro-text meta">
      Vertaling: Willibrordvertaling (1975)<br>
      Kruisverwijzingen: Jeruzalem Bijbel (1966)
    </p>
    </div>
  </div>

  <!-- De knop staat buiten het scrollende deel: op een telefoon met adresbalk of
       met een grotere lettergrootte paste de intro niet op één scherm en viel de
       knop onder de onderkant van het scherm. -->
  <div class="intro-footer">
    <button class="start-button" on:click={onStart}>
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <polyline points="12 16 16 12 12 8"></polyline>
        <line x1="8" y1="12" x2="16" y2="12"></line>
      </svg>
      Begin met lezen
    </button>
  </div>
</div>

<style>
  .intro-container {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  /* Alleen de tekst scrolt; de knop eronder blijft staan. */
  .intro-scroll {
    flex: 1;
    min-height: 0;
    display: flex;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding: 2rem 1.5rem 1rem;
    box-sizing: border-box;
  }

  .intro-footer {
    flex-shrink: 0;
    display: flex;
    justify-content: center;
    padding: 0.75rem 1.5rem calc(1rem + env(safe-area-inset-bottom, 0px));
    background: var(--paper, #f5f5f5);
    box-shadow: 0 -6px 14px rgba(44, 62, 80, 0.05);
  }

  .intro-content {
    /* margin:auto centres the card when there's room, but lets it scroll from
       the very top when it's taller than the screen (no clipped content). */
    margin: auto;
    max-width: 600px;
    width: 100%;
    text-align: center;
  }

  .icon {
    color: #3498db;
    margin-bottom: 1.5rem;
    display: flex;
    justify-content: center;
  }

  h1 {
    font-size: 2.5rem;
    color: #2c3e50;
    margin: 0 0 0.75rem 0;
    font-weight: 700;
  }

  .subheadline {
    font-size: 1.25rem;
    color: #3498db;
    margin: 0 0 1.5rem 0;
    font-weight: 600;
  }

  .intro-text {
    font-size: 1.1rem;
    line-height: 1.7;
    color: #555;
    margin-bottom: 1.5rem;
  }

  .how {
    list-style: none;
    margin: 0 0 1.5rem 0;
    padding: 0;
    text-align: left;
    display: grid;
    gap: 0.75rem;
  }

  .how li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    font-size: 1.05rem;
    color: #444;
  }

  .n {
    flex: 0 0 auto;
    width: 1.75rem;
    height: 1.75rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #3498db;
    color: #fff;
    font-weight: 700;
    font-size: 0.95rem;
  }

  .meta {
    font-size: 0.95rem;
    margin-bottom: 1rem;
  }

  .start-button {
    background: linear-gradient(135deg, #3498db 0%, #2980b9 100%);
    color: white;
    border: none;
    padding: 1rem 2.5rem;
    font-size: 1.1rem;
    font-weight: 600;
    border-radius: 50px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.75rem;
    transition: all 0.3s ease;
    box-shadow: 0 4px 15px rgba(52, 152, 219, 0.3);
  }

  .start-button:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(52, 152, 219, 0.4);
  }

  .start-button:active {
    transform: translateY(0);
  }

  @media (max-width: 768px) {
    h1 {
      font-size: 2rem;
    }

    .intro-text {
      font-size: 1rem;
    }
  }

  /* Small phones: tighten spacing so the intro stays compact */
  @media (max-width: 480px) {
    .intro-scroll {
      padding: 1.5rem 1.25rem 0.75rem;
    }

    .icon {
      margin-bottom: 1.25rem;
    }

    h1 {
      font-size: 1.8rem;
      margin-bottom: 0.5rem;
    }

    .subheadline {
      margin-bottom: 1.25rem;
    }

    .start-button {
      padding: 0.9rem 2rem;
    }
  }

  /* Lage vensters (telefoon met adresbalk, liggend): inkorten zodat er minder
     gescrold hoeft te worden. De knop zelf staat toch al vast onderaan. */
  @media (max-height: 800px) {
    .intro-scroll {
      padding-top: 1.25rem;
      padding-bottom: 0.5rem;
    }

    .icon {
      margin-bottom: 0.75rem;
    }

    .subheadline {
      margin-bottom: 1rem;
    }

    .intro-text {
      margin-bottom: 1rem;
    }

    .how {
      margin-bottom: 1rem;
      gap: 0.6rem;
    }

    .meta {
      margin-bottom: 0.75rem;
    }

    .intro-footer {
      padding-top: 0.5rem;
    }
  }

  /* Heel lage vensters (telefoon liggend): het icoon kost onnodig hoogte. */
  @media (max-height: 480px) {
    .icon {
      display: none;
    }
  }
</style>
