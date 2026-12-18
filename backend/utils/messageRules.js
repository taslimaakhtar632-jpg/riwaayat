function allowed(sender,recipient){return ['customer','vendor','admin'].includes(sender)&&['customer','vendor','admin'].includes(recipient)&&(sender!==recipient||sender==='admin');}
module.exports={allowed};
