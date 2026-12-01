# Иллюстрации LangPlot

## Логотип и иконки сайта

Знак попугая подготовлен по изображению, предоставленному пользователем. Контуры переведены в SVG, сохранены мятный силуэт, бирюзовый клюв и глаз. Вектор имеет прозрачный фон и используется общим компонентом `Brand` вместе с текстовой надписью `langplot.` на главной, в кабинете, авторизации и игре.

- `apps/web/public/assets/brand/parrot.svg` — векторный знак без фоновой подложки.
- `apps/web/src/app/icon.svg` — иконка вкладки с тёмной скруглённой подложкой.
- `apps/web/src/app/favicon.ico` — совместимая ICO-версия с размерами 16, 32 и 48 px.
- `apps/web/src/app/apple-icon.png` — иконка 180 × 180 px для сохранения сайта на домашний экран iOS.

Иконки подключаются файловой metadata-конвенцией Next.js. Все файлы локальные; исходный пользовательский PNG для запуска приложения не требуется.

## Иллюстрации языковых миров

Обе иллюстрации созданы встроенным инструментом imagegen специально для концепции LangPlot. Это атмосферные изображения; они не обозначают опубликованные сюжеты или реальные курсы.

- `apps/web/public/images/english-world.webp` — оригинальная иллюстрация из подготовленной ранее презентации LangPlot: вечерняя английская станция, девушка в тёплом пальто с телефоном, тёмно-бирюзовая палитра и янтарные фонари. Исходник сохранён у пользователя в каталоге сгенерированных изображений, версия WebP включена в Git.
- `apps/web/public/images/german-world.webp` — новая иллюстрация университетского квартала. Создана встроенным imagegen, затем перекодирована в WebP без изменения содержания. Итоговый промпт ниже.

> Create an original cinematic environment illustration for LangPlot, a language learning visual novel website. Wide landscape 16:9. A quiet old German university quarter at blue hour, cobblestone street leading past an intimate warmly lit bookshop and café into a distant stone arch. German half-timber architecture mixed with brick, subtle wet reflections, amber window lights, dark teal foliage and deep midnight blue sky. A small bicycle near the bookshop, no people close up. Painterly high-end narrative video game background, rich hand-painted detail, confident composition, atmospheric depth, inviting and curious rather than scary. Large simple shadowed areas along bottom for UI overlays. Restrained amber and turquoise palette, no saturated purple, no neon, no typography, no letters, no logos. This is atmosphere only, not a specific story or course.

Шрифт Manrope поставляется локально через `@fontsource-variable/manrope` (SIL Open Font License, лицензия в пакете). Иконки — `lucide-react` (ISC). В рабочем интерфейсе нет запросов к Google Fonts, CDN изображений, аналитике или внешним моделям.

## Последний ряд

В `apps/web/public/assets/last-row/` лежат оригинальные иллюстрации ImageGen для первого урока: остановка, пустой салон, варежка с билетом и два портрета с прозрачным фоном. Текст и время на игровом билете отрисовываются интерфейсом. Дождь, помеха рации и сигнал сообщения синтезированы для LangPlot и поставляются локальными WAV-файлами.

## Иллюстрации уроков 2–15

Фоны и портреты созданы встроенным imagegen для текущего проекта. Файлы поставляются локально в `apps/web/public/assets/first-act/`. Исходные изображения сохранены в каталоге генерации Codex. Формат WebP получен с сохранением прозрачности портретов.

Промпты фонов

- `workshop.webp` — Environment concept art for a cinematic detective visual novel set in fictional Alder Switch in the American Cascade mountains. Wide landscape 1536x1024. Interior of a modest old bus repair workshop at rainy evening, small upstairs kitchenette visible up stairs, two clean mugs on workbench, one dirty mug with screws on windowsill, a worn desk with closed drawer, taped spare key, warm desk lamp, blue green shadows and muted amber practical lights. Empty environment without people. Painterly realistic graphic novel quality, restrained atmosphere of a small town mystery, spacious lower third to overlay dialogue, coherent architecture, no typography or logos.

- `diner.webp` — Wide cinematic environment for a realistic painterly detective visual novel, 1536x1024. Small American Cascade mountain town diner at gray rainy morning. Warm wood counter and coffee cups, red glove on a white saucer, three mismatched chairs by a kitchen stove, sliced onion on folded newspaper, one unoccupied chair with worn blue seat, mountain forest glimpsed out misty window. Empty room without people. Warm amber pools of light with cool blue green shadows, restrained lived in realism, visually layered mystery atmosphere, lower third left dark enough for dialogue UI. No text no logos.

- `dispatch.webp` — Wide environment art for a cinematic small town detective visual novel, realistic painterly style, 1536x1024. Small bus dispatch station in American Cascade mountains at early dawn after rain. Worn radio desk, analog clock, paper tape and blue pen, orange peel spiral on table, red raincoat on hook, simple keys hanging on wall, pale blue window light and dim amber desk lamp, an empty chair pulled back. Empty room without people, no ominous monsters, subtle uncertainty, dark bottom third for dialogue UI. No legible letters, no logos.

- `headquarters.webp` — Cinematic environment for a realistic painterly visual novel detective thriller. Wide 1536x1024. Back room of a small mountain town grocery store used as a search headquarters, folding table with white witness cards and blank blue green forms, blue waterproof jacket on chair, old map with no legible writing pinned on wall, flashlights, spare batteries, thermos. Late gray morning rainy Pacific Northwest light, muted amber overhead bulb, deep teal gray shadows, empty room without people, grounded careful detail, bottom third dark for text overlay. No letters or logos.

Общий промпт портретов

Single character sprite for a grounded detective visual novel, realistic painterly style, restrained cinematic amber rim light and cool teal shadows, consistent human proportions, waist-up portrait in 3/4 view slightly facing left, full head and both shoulders visible, isolated on truly transparent background, no environment, no frame, no text, no props obscuring face.

Персонажи

- `mae.webp` — Mae Rowe, a 34-year-old American small-town bus dispatcher. Worn moss-green cardigan over dark shirt, practical tied-back auburn hair, paper label rolled between fingers, thoughtful watchful expression and restrained warmth.

- `nell.webp` — Nell Dale, a 31-year-old contemporary Native American woman from a fictional Cascade mountain community. Bus mechanic, practical dark hair tied back, repaired navy work jacket, grease on fingers holding an ordinary pencil, composed skeptical attentive expression. Contemporary everyday work clothes.

- `ada.webp` — Ada Dale, a 64-year-old contemporary Native American woman from the Cascade mountains, former school cook. Short graying dark hair, simple knitted gray cardigan and dark everyday shirt, strong lined face, thoughtful direct expression, one hand on folded kitchen towel. Contemporary everyday clothing.

- `ruth.webp` — Ruth Bell, a 49-year-old American woman leading a small-town rescue service. Practical short dark-blond hair, weathered blue waterproof jacket over dark shirt, a simple clipboard held low, composed and exacting expression with restrained fatigue.

- `jo.webp` — Jo Park, a 30-year-old American woman running a family diner in a Cascade mountain town. Dark hair pinned back, plain rust brown shirt and faded apron, a small order slip held low, observant sympathetic expression with tired humor.

## Иллюстрации полного сезона

Созданы встроенным imagegen и сохранены в `apps/web/public/assets/season/`. Фоны предназначены для сцен депо, дома Дейл, нижнего поста, тропы и школьного зала. Портрет Анны сохраняет прозрачность. Промпты

- `depot.webp` — Cinematic environment concept art for a realistic painterly detective visual novel in fictional Alder Switch, American Cascade mountains. Wide landscape 1536x1024. Interior of old regional bus depot at night, empty weathered bus with maintenance door open, wooden tool rack, paper ticket rolls, work lamp over bench, cap holding a small screw, vintage radio, rain on high windows. Muted amber pools of light and dark teal shadows, grounded lived-in realism, dark empty lower third for dialogue overlay. Empty room, no people no text no logos.

- `family.webp` — Cinematic environment concept art for realistic painterly visual novel. Wide 1536x1024. Everyday contemporary family kitchen in a fictional Native American community in the American Cascade mountains. Warm modest home, ordinary painted cabinets, kettle and onion by old stove, family photographs with no identifiable faces, paper sewing pattern and a wooden ruler with two small carved notches on kitchen table, spare wool socks in a glass jar. Misty forest outside. Personal, grounded, modern everyday life. Muted amber and teal palette, empty room without people, no text no logos, lower third quiet for dialogue.

- `lowerpost.webp` — Wide cinematic environment for realistic painterly detective thriller visual novel in the Cascade mountains, 1536x1024. Abandoned lower bus dispatch shelter in the mountain forest at rainy night. Narrow concrete room with two heavy doors, old disconnected radio on desk, a spoon and glass beside wet paper, dim amber maintenance lamp, water beginning to seep under one threshold. Evidence of an ordinary person trying to signal outside, subtle tension and uncertainty, dark teal shadows, empty environment without people, no text no logos.

- `trail.webp` — Wide cinematic landscape for realistic painterly mountain detective thriller visual novel, 1536x1024. Narrow forest trail above a mountain creek in the American Cascades after a landslide. Wet wooden steps, ordinary rope secured beside a second exit, two paired notches on an old plain wooden rail, mist between dark fir trees, overcast dawn light, a faint warm glow from distant town. Grounded realistic hazards, subtle ancient atmosphere through weathered land, no magical runes, no people, dark lower third for dialogue, muted teal gray and amber.

- `hall.webp` — Wide environment concept art for a realistic painterly small town detective visual novel, 1536x1024. Empty school meeting hall in a Cascade mountain town on quiet late morning. Mismatched rows of wooden chairs, one chair facing a simple desk, three plain envelopes and a clean sheet on desk, an open door and wide windows with cloudy mountain light, one old workbench at side. Calm emotional aftermath of a difficult public truth, restrained warm amber and cool teal palette, empty without people, no legible letters no logos, dark lower third for dialogue overlay.

- `porch.webp` — Wide cinematic realistic painterly environment for a detective visual novel in fictional Alder Switch in the Cascade mountains, 1536x1024. Covered wooden front porch and small front room of a modest contemporary family house, rain boots and a jar of spare socks, plain table with sewing paper and a closed family photo album, ordinary everyday furnishings, kitchen door visible at back with its chain closed. Misty forest outside. Restrained amber lamp and cool teal daylight, lived-in contemporary family home, no people, no text, no logos, calm dark lower third for dialogue.

- `anna.webp` — Single character sprite for a grounded detective visual novel, realistic painterly style matching restrained amber rim light and cool teal shadows. Anna Somova, a 48-year-old Russian mother from Perm, practical shoulder-length dark brown hair with a few gray strands, ordinary soft blue cotton blouse, attentive tired face and reserved warmth, one hand holding an everyday smartphone low. Waist-up 3/4 portrait facing slightly left, full head and both shoulders visible, contemporary everyday appearance, isolated on truly transparent background, no scenery, no text, no logos.

## Предыстория «Последней переклички»

Три оригинальные иллюстрации созданы встроенным imagegen (не CLI/API fallback) для вступления. Итоговые файлы находятся в проекте: `apps/web/public/assets/story/letter.webp`, `apps/web/public/assets/story/workshop.webp`, `apps/web/public/assets/story/journey.webp`. Оптимизированы в WebP шириной 1280 px, суммарно около 456 КБ. Исходные PNG сохранены в каталоге сгенерированных изображений Codex; проект ссылается только на локальные WebP. При запуске нет внешних запросов за картинками. Портреты остальных героев переиспользуются из курса.

Финальные промпты (встроенный imagegen):

**letter.webp**

> Use case: illustration-story. Asset type: original full-bleed background for the illustrated prologue of LangPlot's detective visual novel 'The Last Roll Call'. Wide landscape 16:9, painterly cinematic realism, grounded contemporary everyday life, restrained dark teal shadows and amber practical light, textured brushwork, subtle melancholy and warmth, no neon, no horror imagery. Scene: a modest apartment in Perm, Russia, on a rainy afternoon. Lev Somov, a 23-year-old Russian man with short slightly tousled dark brown hair, clean-shaven face, slim build, ordinary charcoal sweater, sits beside a small home bicycle-repair workbench. He looks thoughtfully at an everyday smartphone with an unreadable screen, a half-packed dark canvas backpack on the chair beside him, a bicycle wheel and a few ordinary repair tools nearby. This is the quiet moment when he considers his uncle's invitation to help at a workshop in a small American mountain town and spend a week with him. Medium-wide three-quarter view, show his face clearly and naturally, no other characters. Cinematic storytelling environment, inviting and believable. Keep lower left relatively simple for optional UI overlay; detailed subject on the right half but leave generous headroom and safe crop for portrait mobile view. No typography, no readable letters, no speech bubbles, no logos, no watermark. Original scene, not a collage.

**journey.webp**

> Use case: illustration-story. Asset type: original prologue background for LangPlot, a cinematic detective visual novel set in fictional Alder Switch in the American Cascade mountains. Wide landscape 16:9. A quiet approach to a small forest mountain town seen through the side window of a modest intercity bus, late afternoon turning into dusk. In the immediate right foreground, Lev Somov, a 23-year-old Russian man, short slightly tousled dark brown hair, clean shaven, slim build, ordinary charcoal sweater and dark canvas backpack on his lap, is seen in thoughtful profile looking out the window. Beyond glass dotted with fine rain is a winding road between dark fir forests, a few warm wooden houses and a modest roadside repair workshop in the valley, distant gray mountain ridges. This is his first journey to visit his uncle. Painterly cinematic realism with subtle textured brushwork, dark teal shadows and restrained amber light, natural human proportions. Immersive and curious, believable contemporary everyday place, no supernatural symbols, no threat, no horror. Landscape fills most of frame; face profile on right with generous crop margins for mobile. No readable text, no labels, no signs, no typography, no logos or watermark.

**workshop.webp**

> Use case: illustration-story. Asset type: original illustrated prologue scene for LangPlot's cinematic detective visual novel 'The Last Roll Call'. Wide landscape 16:9. Inside a modest old vehicle-repair workshop in fictional Alder Switch, American Cascade mountains. Ilya Somov, a 52-year-old Russian mechanic with short graying hair, a full short gray beard, strong lined face, worn olive work shirt with sleeves rolled up and a beige undershirt, is quietly preparing for his nephew's visit. Medium-wide shot, he puts a clean mug and an ordinary spare key on a small wooden work table near stairs leading to a modest upstairs room. Another old mug with a few screws sits on the windowsill. Tools hang neatly in the background. Warm desk lamp, gray rainy late afternoon through workshop windows, lived-in humble materials. His expression is reserved but welcoming, no smile for camera. Painterly cinematic realism, subtle textured brushwork, natural proportions, restrained amber practical light against dark teal shadows. Calm everyday family moment, no mystery clues or future revelations, no supernatural elements. Keep key subject near right center with generous safe crop and quiet lower third. No additional people, no readable labels, no typography, no logos, no watermark.

## Озвучка English A2

В assets/voices/en-a2 подготовлены 1 142 реплики десяти персонажей через Gemini 3.1 Flash TTS. Постоянные голоса и актёрская подача заданы в content/courses/en-a2-voices.json. manifest.json связывает точный текст и персонажа с локальным MP3. Файлы имеют один канал, частоту 24 кГц и поток 64 кбит/с. Громкость нормализована для диалогов. Ключ генерации хранится в локальном .env.

Все 103 реплики Джо Парк заново сгенерированы женским голосом Erinome. Исправлено ошибочное мужское описание в TTS-профиле: Джо — тридцатилетняя хозяйка семейного кафе. Голос имеет `gender: female` в каталоге Gemini; режиссёрская инструкция закрепляет женскую подачу и понятный для A2 темп. Обновлены MP3 и ссылки манифеста с новыми именами файлов, поэтому прежние записи не подхватываются из браузерного кэша. Озвучка других персонажей и тексты уроков не менялись.

Проверены декодирование всех 103 новых MP3, соответствие реплик исходным сценам и неизменность остальных 1 039 записей манифеста. Прежние мужские файлы Джо удалены. В Edge проверены воспроизведение нового файла в уроке «Варежка на блюдце» и ответ HTTP 206 при частичной загрузке.

## English A1 и English B1

- `assets/new-courses/airport.webp` — зал прилёта небольшого горного аэропорта, июнь 2006 года. Иллюстрация ImageGen: пустая стойка, скамья с карточкой, сумка, тёплый свет из-за матового стекла и силуэты гор.
- `assets/new-courses/courtyard.webp` — мокрый двор за кафе Джо и дверь соседнего склада, ноябрь 2026 года. Иллюстрация ImageGen: птичий домик на стойке, нетронутая еда, облачное небо, приглушённые сине-зелёные и янтарные тона.
- `assets/voices/en-a1/` и `assets/voices/en-b1/` — локальный синтез английских реплик голосом Microsoft Zira Desktop, с разным темпом для двух уровней. Файлы сжаты в MP3 через FFmpeg. Одинаковый текст внутри уровня использует один клип.

# Немецкая трилогия

Четыре оригинальных фона созданы встроенным ImageGen для «Права на завтра» и сохранены в `apps/web/public/assets/german/`: `lindenfeld.webp`, `school.webp`, `laboratory.webp`, `transition.webp`. Исходные PNG оставлены в каталоге generated_images Codex; рабочие WebP имеют ширину 1600 пикселей. Существующий аэропорт используется в прибытии A1.

Промпты генерации:

- **Lindenfeld:** A cinematic visual novel background, wide landscape 16:9. Lindenfeld, a fictional small German university town in 2027. Rainy blue evening, cobbled street, modest Jugendstil apartments, tram rails, warm bakery window, a lone folded umbrella beside a noticeboard. Quiet grounded everyday life with a barely perceptible uncanny pause. Painterly realistic game concept art, subtle grain, deep teal shadows and amber lamps. No people in foreground, no text, no lettering, no logos. Space in lower third for a dialogue UI.
- **School:** Wide cinematic 16:9 visual novel background. Small adult language school classroom in a German town, 2027. Empty mismatched desks, pencils, soft green chairs, rain on courtyard windows, warm desk lamp, noticeboard with blurred anonymous papers, a repaired umbrella beside the door. Grounded intimate suspense without horror, realistic painterly game concept art. Muted teal and amber colors, subtle grain. No readable text, no symbols, no people. Lower third uncluttered for dialogue UI.
- **Laboratory:** Wide cinematic 16:9 visual novel background. Independent university engineering laboratory in Lindenfeld Germany in 2038. Practical workbenches, handwritten notebooks without readable lettering, cables, a restrained experimental circular receiver assembly, no fantasy neon. Warm task light against blue rainy window; one small analogue clock is out of step with a second clock. Mystery through ordinary details, grounded science fiction thriller, painterly realistic premium game concept art, teal and amber palette. No people, no readable text, no logos. Lower third open for dialogue UI.
- **Transition:** Wide cinematic 16:9 visual novel background. A grounded science fiction thriller set in 2042 in a converted German industrial building. A passenger transition doorway, brushed steel and ceramic insulators, numbered indicator lights without legible text, cables, safe exit walkway. Through the rectangular opening a courtyard with impossible winter snow contrasts with warm summer evening outside it. Atmospheric and restrained, human scale, painterly realistic game concept art, teal shadow and muted amber light, subtle grain. No characters, no lettering, no logos. Open lower third for dialogue UI.

Немецкие реплики используют локальную Piper/Thorsten озвучку CC0 в `assets/voices/de-a1`, `de-a2`, `de-b1`; см. [описание курсов](GERMAN_COURSES.md). Эти ресурсы доступны независимо от внешних TTS-сервисов.

## Испанская трилогия

Четыре оригинальные иллюстрации созданы встроенным ImageGen и сохранены как WebP шириной 1600 пикселей в `apps/web/public/assets/spanish/`:

- `cargo.webp` — ночной порт и запечатанный золотой груз; обложка Spanish A1 и испанского языка в каталоге.
- `seville.webp` — андалусский внутренний двор для глав A1.
- `reflections.webp` — реставрационная мастерская с зеркалами во Веракрусе; обложка A2.
- `treasury.webp` — древняя горная казна с современным безопасным проходом; обложка B1.

Точные промпты и исходные имена ImageGen сохранены в [spanish-art-prompts.json](spanish-art-prompts.json). Иллюстрации используются локально без внешних загрузок. Немецкая обложка в выборе языков теперь использует существующий фон курса `assets/german/transition.webp`.

В `assets/voices/es-a1`, `es-a2`, `es-b1` находятся 1 586, 1 993 и 2 425 локальных MP3 соответственно: персонажи, записи, словарные карточки и грамматические модели. Формат — один канал, 24 кГц, 64 кбит/с, нормализованная громкость. Синтез Piper/DaveFX, голос CC0; см. [описание курсов](SPANISH_COURSES.md).

## Gemini TTS: немецкий и испанский

Основная озвучка шести курсов использует Gemini 3.8 Flash TTS и отдельные немецкие и испанские голоса персонажей. Новые записи находятся в `assets/voices/de-a1-gemini`, `de-a2-gemini`, `de-b1-gemini`, `es-a1-gemini`, `es-a2-gemini`, `es-b1-gemini`; в каждом каталоге есть манифест с точным текстом, говорящим, голосом и моделью. Подробности генерации, покрытие и проверка описаны в [GEMINI_VOICEOVER.md](GEMINI_VOICEOVER.md).

Прежние каталоги Piper сохранены для исходных игровых пакетов. API отдаёт новую проверенную запись по тексту и персонажу, поэтому сохранённое прохождение получает озвучку без изменения сценария и прогресса. При воспроизведении используются только локальные MP3.
