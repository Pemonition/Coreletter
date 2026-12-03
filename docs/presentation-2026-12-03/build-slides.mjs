// Run inside Artifact Session with its prebound presentation, never as a standalone builder.
export async function addSlides({ presentation, input }) {
  for (const { slide: d, index: i } of input.batch) {
    const s = presentation.slides.add({ width: 1280, height: 720 });
    const dark = [4, 5, 6].includes(i);
    const ink = dark ? '#E6ECF3' : '#0E1B2C';
    const accent = dark ? '#9CC2FF' : '#12263F';
    const muted = dark ? '#8A9BB0' : '#5B6B7E';
    s.background.fill = dark ? '#0C1522' : '#EDF0F3';
    const text = (value, x, y, width, height, size, color, font = 'Arial') => {
      const box = s.shapes.add({ geometry: 'textbox', position: { left: x, top: y, width, height }, fill: 'none', line: { fill: 'none', width: 0 } });
      box.text = value;
      box.text.style = { fontSize: size, color, fontFamily: font };
    };
    text(d.title, 76, 60, 1125, 100, '36pt', accent, 'Georgia');
    text(d.lead, 80, 180, 1100, 90, '25pt', ink);
    text(d.body, 80, 292, 1100, 310, i === 9 ? '22pt' : '24pt', ink);
    text(`${String(i + 1).padStart(2, '0')} / 10`, 1090, 650, 140, 32, '14pt', muted);
    s.speakerNotes.text = d.notes;
  }
  return { slides: presentation.slides.items.length };
}
