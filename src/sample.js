// The illustration is generated once per starter project and is editable source.
function mountains(){
 let n=47
 function rand(){ n=n*16807%2147483647; return n/2147483647 }
 function ridge(points,rough){
   function segment(x,y,X,Y){
     if(X-x<4) return 'L'+X+' '+Math.round(Y)
     const mid=Math.floor((x+X)/2), height=(Y+y)/2+(rand()-.5)*rough*(X-x)**.78
     return segment(x,y,mid,height)+segment(mid,height,X,Y)
   }
   let d='M0 '+points[0]
   for(let i=1;i<points.length;i++)d+=segment((i-1)*100,points[i-1],i*100,points[i])
   return d+'V520H0Z'
 }
 const layers=[
 ['#ca86bd',[285,310,316,318,325,280,310,276,291,238,274,209,265]],
 ['#9762ae',[272,317,351,325,359,343,300,331,286,303,255,220,170]],
 ['#65418e',[310,327,311,354,373,387,362,324,333,288,260,296,229]],
 ['#442b73',[282,315,353,370,383,420,401,387,367,332,325,278,291]],
 ['#281c56',[343,372,377,404,420,448,445,409,422,384,345,337,290]],
 ['#170f38',[366,409,425,453,468,480,487,457,451,414,396,351,326]]]
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 520" preserveAspectRatio="none">
 <defs>
  <linearGradient id="sky" x2="0" y2="1">
   <stop stop-color="#4d399e"/><stop offset=".36" stop-color="#b573db"/>
   <stop offset=".63" stop-color="#ffada5"/><stop offset="1" stop-color="#ffc285"/>
  </linearGradient>
  <radialGradient id="haze"><stop stop-color="#ffce95"/><stop offset="1" stop-color="#ff947a" stop-opacity="0"/></radialGradient>
 </defs>
 <path fill="url(#sky)" d="M0 0H1200V520H0Z"/>
 <ellipse cx="864" cy="253" rx="490" ry="301" fill="url(#haze)"/>
 <circle cx="860" cy="235" r="79" fill="#fff1cc"/>
 <g fill="white" opacity=".76">
 ${Array.from({length:105},()=>`<circle cx="${Math.floor(rand()*1200)}" cy="${Math.floor(rand()*194)}" r="${(.4+rand()*1.4).toFixed(1)}"/>`).join('\n ')}
 </g>
 ${layers.map(([color,pts])=>`<path fill="${color}" d="${ridge(pts,1.18)}"/>`).join('\n ')}
 </svg>`
}
export function starter(){
 return {
 'index.html':`<!DOCTYPE html>
<html lang="en">
  <head>
    <title>Horizon</title>
    <link rel="stylesheet" href="styles.css">
  </head>
  <body>
    <main class="hero">
      <h1>Beyond the ordinary.</h1>
      <p>Discover your next adventure.</p>
      <details>
        <summary>Explore trails</summary>
        Alpine Loop · 4.2 km
      </details>
    </main>
  </body>
</html>`,
 'styles.css':`body {
  margin: 0;
  font-family: Arial, sans-serif;
  color: white;
  background: #382457;
}
.hero {
  box-sizing: border-box;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  padding: 7%;
  background: linear-gradient(90deg, #1b104bb8, transparent 75%),
    url("assets/sunset.svg") center / 100% 100%;
}
h1 {
  font-size: clamp(23px, 5.6vw, 72px);
  letter-spacing: -.05em;
  margin: 0;
}
p { margin: 0.6em 0 1.6em; font-size: clamp(14px, 2.45vw, 28px) }
summary {
  display: inline-block;
  cursor: pointer;
  background: white;
  color: #281e48;
  border-radius: 100px;
  padding: 0.85em 1.55em;
  font-size: clamp(12px, 1.95vw, 22px);
  font-weight: 600;
}
details[open] summary { display: block; margin-bottom: 12px; }
`,
 'assets/sunset.svg':mountains(),
 'README.md':'# Horizon\n\nA collaborative landing page. Edit index.html or styles.css to update the preview. Open a chat to discuss changes, or attach a file reference to a message.\n'
 }
}
