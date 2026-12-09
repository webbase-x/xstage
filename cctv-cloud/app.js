'use strict';
const grid=document.getElementById('grid'), layout=document.getElementById('layout');
layout.addEventListener('change',()=>{grid.className='grid c'+layout.value});
document.getElementById('search').disabled=true;
