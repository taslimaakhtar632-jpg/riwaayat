const fs=require('fs'),path=require('path');
// Use a locally copied, trusted MySQL RSA public key if present; do not enable
// insecure automatic key retrieval or ship the key from another computer.
module.exports=function dbSecurity(){
 const key=path.join(__dirname,'..','mysql-public-key.pem');
 return fs.existsSync(key)?{serverPublicKey:fs.readFileSync(key,'utf8')}:{};
};
