import{ model, Schema } from "mongoose";

const userSchema= new Schema({
    email:String,
    password:String,
    role:{type:String,
        default:"user"
    },
    resettoken:String,
    resetTokenExpiration: Date
},{
    timestamps:true,
    // Never send secrets to the client
    toJSON:{
        transform:(doc,ret)=>{
            delete ret.password
            delete ret.resettoken
            delete ret.resetTokenExpiration
            return ret
        }
    }
})

const User=model("User",userSchema)

export default User

