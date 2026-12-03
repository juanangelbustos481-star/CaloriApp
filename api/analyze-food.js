const MAX_IMAGE_CHARS = 4_000_000;
const ALLOWED_IMAGE_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,'
];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'El análisis de fotografías aún no está configurado en el servidor.'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const imageDataUrl = body && body.imageDataUrl;
    if (typeof imageDataUrl !== 'string' ||
        !ALLOWED_IMAGE_PREFIXES.some(prefix => imageDataUrl.startsWith(prefix)) ||
        imageDataUrl.length > MAX_IMAGE_CHARS ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(imageDataUrl.slice(imageDataUrl.indexOf(',') + 1))) {
      return res.status(400).json({ error: 'La imagen no es válida o supera el tamaño permitido.' });
    }

    const encodedImage = imageDataUrl.slice(imageDataUrl.indexOf(',') + 1);
    if (!encodedImage.length || encodedImage.length % 4 !== 0) {
      return res.status(400).json({ error: 'El contenido de la imagen está incompleto.' });
    }

    const prompt = [
      'Analiza la fotografía de comida para una aplicación informativa de registro de alimentos.',
      'Responde en español y devuelve únicamente un objeto JSON con la forma:',
      '{"items":[{"name":"nombre del alimento","portion":"descripción de la porción","amount":150,"unit":"g","calories":0,"protein":0,"carbs":0,"fat":0,"confidence":0.0,"note":"breve explicación de incertidumbre"}]}.',
      'Da prioridad a preparaciones habituales en México cuando sean visibles: tacos (incluidos al pastor, de guisado o de canasta), quesadillas, sopes, tlacoyos, tostadas, tamales, enchiladas, chilaquiles, pozole, mole, menudo, tortas, pambazos, elotes, esquites, arroz, frijoles y sopas.', 
      'Si reconoces un platillo compuesto, usa el nombre del platillo y menciona en note los componentes visibles; no desgloses ingredientes que no puedas distinguir.', 
      'Las recetas mexicanas varían mucho por región y hogar: no supongas cantidades de aceite, crema, queso, salsas, rellenos o acompañamientos que no sean visibles. Indica incertidumbre cuando la receta no se pueda conocer por la foto.',
      'Identifica como máximo 8 alimentos que realmente puedas distinguir.',
      'Estima la cantidad visible con un número amount y una unidad unit. Usa g para sólidos pesables, ml para líquidos, pieza para unidades contables o porción si no es posible estimar gramos o mililitros. Los valores nutricionales deben corresponder exactamente a amount y unit, no a 100 g salvo que amount sea 100.',
      'Usa números no negativos; confidence debe estar entre 0 y 1.',
      'Si no puedes identificar comida con claridad, devuelve {"items":[]}.',
      'No inventes ingredientes ocultos, marcas, recetas exactas ni tamaños precisos.',
      'Aclara en note cuando aceite, salsas, rellenos, profundidad del plato o perspectiva impidan estimar bien.',
      'No des consejos para bajar de peso, metas de calorías, juicios sobre la comida ni diagnósticos médicos.'
    ].join(' ');

    const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.2,
        max_tokens: 900,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'Eres un asistente prudente de identificación visual de alimentos. Tus valores son estimaciones, no mediciones.' },
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageDataUrl, detail: 'high' } }
            ]
          }
        ]
      })
    });

    if (!upstream.ok) {
      const status = upstream.status;
      return res.status(status === 429 ? 429 : 502).json({
        error: status === 429
          ? 'El servicio de análisis está ocupado. Inténtalo más tarde.'
          : 'El servicio de análisis no pudo procesar la imagen.'
      });
    }

    const result = await upstream.json();
    const content = result.choices && result.choices[0] &&
      result.choices[0].message && result.choices[0].message.content;
    const parsed = JSON.parse(content || '{"items":[]}');
    const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 8) : [];
    const clean = items.map(item => ({
      name: String(item.name || 'Alimento').slice(0, 90),
      portion: String(item.portion || 'Porción aproximada').slice(0, 100),
      amount: Math.max(0.1, Math.min(10000, Number(item.amount) || 100)),
      unit: ['g', 'ml', 'pieza', 'porción'].includes(item.unit) ? item.unit : 'porción',
      calories: Math.max(0, Math.min(5000, Number(item.calories) || 0)),
      protein: Math.max(0, Math.min(500, Number(item.protein) || 0)),
      carbs: Math.max(0, Math.min(1000, Number(item.carbs) || 0)),
      fat: Math.max(0, Math.min(500, Number(item.fat) || 0)),
      confidence: Math.max(0, Math.min(1, Number(item.confidence) || 0)),
      note: String(item.note || 'Estimación visual; confirma la cantidad y preparación.').slice(0, 220)
    }));

    return res.status(200).json({ items: clean });
  } catch {
    return res.status(400).json({ error: 'No se pudo leer la solicitud. Intenta con otra fotografía.' });
  }
}
