// Uniforma posizione e stile del titolo fra le diverse stanze.
export function drawRoomHeading(context, title, width, height, subtitle = []) {
  // Usiamo come riferimento un canvas alto 640 pixel per scalare insieme caratteri, ombra e spaziatura.
  const scale = height / 640;
  const x = width / 2;
  const y = height / 2;

  // Salviamo lo stato del disegno per poter ripristinare lo stile della parete dopo il titolo.
  context.save();
  context.fillStyle = '#fff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = '#000';
  context.shadowBlur = 10 * scale;
  context.font = `300 ${54 * scale}px Roboto, sans-serif`;
  context.fillText(title, x, y, width - 64);
  // Distribuiamo le righe del sottotitolo sotto il centro con un passo costante.
  context.font = `300 ${20 * scale}px Roboto, sans-serif`;
  subtitle.forEach((line, index) => {
    context.fillText(line, x, y + (42 + index * 22) * scale, width - 80);
  });
  context.restore();
}
