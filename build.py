from pathlib import Path
root=Path(__file__).parent
html=(root/'src/index.template.html').read_text()
css=(root/'src/style.css').read_text()
app=(root/'src/app.js').read_text()
three=(root/'vendor/three.min.js').read_text()
html=html.replace('{{CSS}}',css).replace('{{THREE}}',three).replace('{{APP}}',app)
out=root/'index.html'
out.write_text(html,encoding='utf-8')
out2=root/'境材3D选材展厅_V4.html'
out2.write_text(html,encoding='utf-8')
print('built',out, len(html))
