/** @type {import('next').NextConfig} */
module.exports={webpack:(c)=>{c.resolve.alias.canvas=false;c.resolve.alias.encoding=false;return c}};
